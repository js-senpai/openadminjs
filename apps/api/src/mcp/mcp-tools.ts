import { Inject, Injectable, HttpException } from "@nestjs/common";
import { z } from "zod";
import { AdminResourceService } from "../admin/admin-resource.service";
import { has } from "../admin/resource-policy";
import { resources } from "../resources/registry";
import type { McpPrincipal } from "./mcp-auth";

const slug = z.string().min(1).max(128);
const id = z.string().min(1).max(256).refine(s => !s.includes("\x00"));
const data = z.record(z.string(), z.unknown());
const schemas = {
  list_resources: z.strictObject({}),
  list_records: z.strictObject({ resource: slug, page: z.number().int().min(1).max(10000).optional(), limit: z.number().int().min(1).max(20).optional(), search: z.string().max(256).optional(), sort: z.string().max(256).optional() }),
  get_record: z.strictObject({ resource: slug, id }),
  create_record: z.strictObject({ resource: slug, data }),
  update_record: z.strictObject({ resource: slug, id, data }),
  delete_record: z.strictObject({ resource: slug, id }),
  run_action: z.strictObject({ resource: slug, id, action: slug, input: data.optional() })
};
type ToolName = keyof typeof schemas;
const descriptions: Record<ToolName, string> = {
  list_resources: "Discover exposed admin resources, fields and permitted operations.",
  list_records: "List records with bounded pagination and existing record/field permissions.",
  get_record: "Read one record by ID.",
  create_record: "Create a record using the resource validation and hooks.",
  update_record: "Update one record by ID. Ask the user before consequential changes.",
  delete_record: "Delete one record by ID. Confirm the exact record with the user first.",
  run_action: "Execute a configured resource action. Confirm side effects with the user first."
};
const blockedModels = new Set(["apiToken", "session", "sessionToken", "refreshToken", "passwordResetToken", "emailVerificationToken", "userRole", "role", "permission", "rolePermission", "setting"]);
export const isToolName = (name: string): name is ToolName => Object.hasOwn(schemas, name);
function safeTree(value: unknown, depth = 0): boolean {
  if (depth > 20) return false;
  if (value === null || typeof value !== "object") return true;
  return Object.entries(value).every(([k, v]) => !["__proto__", "prototype", "constructor"].includes(k) && safeTree(v, depth + 1));
}
export const toolError = (text: string) => ({ isError: true, content: [{ type: "text", text }] });
function success(value: unknown) {
  const text = JSON.stringify(value ?? null, (_key, v: unknown) => typeof v === "bigint" ? String(v) : v);
  // Never signal that a completed mutation failed merely because its response is large.
  return { content: [{ type: "text", text: Buffer.byteLength(text) <= 256_000 ? text : "Operation completed; result too large to return. Use smaller pages or read the record separately." }] };
}

@Injectable()
export class McpTools {
  constructor(@Inject(AdminResourceService) private readonly service: AdminResourceService) {}
  private eligible(user: McpPrincipal, allowed: Set<string>) {
    return resources.filter(r => allowed.has(r.name) && !blockedModels.has(r.model) &&
      r.name !== "api-tokens" && has(user, r.permissions.read));
  }
  private names(user: McpPrincipal, allowed: Set<string>, tool: ToolName): string[] {
    return this.eligible(user, allowed).filter(r => {
      if (tool === "list_resources" || tool === "list_records" || tool === "get_record") return true;
      if (!user.writeAllowed) return false;
      if (tool === "create_record") return r.name !== "files" && has(user, r.permissions.create);
      if (tool === "update_record") return has(user, r.permissions.update);
      if (tool === "delete_record") return has(user, r.permissions.delete);
      return Object.values(r.actions ?? {}).some(a => Boolean(a.handler) && has(user, a.permission));
    }).map(r => r.name);
  }
  list(user: McpPrincipal, allowed: Set<string>) {
    return (Object.keys(schemas) as ToolName[]).flatMap(name => {
      const names = this.names(user, allowed, name);
      if (name !== "list_resources" && !names.length) return [];
      const readOnly = ["list_resources", "list_records", "get_record"].includes(name);
      return [{ name, description: descriptions[name], inputSchema: z.toJSONSchema(schemas[name]),
        annotations: { readOnlyHint: readOnly, destructiveHint: !readOnly, idempotentHint: readOnly, openWorldHint: !readOnly } }];
    });
  }
  async call(name: string, input: unknown, user: McpPrincipal, allowed: Set<string>) {
    if (!isToolName(name) || !safeTree(input)) return toolError("Unknown tool or invalid arguments");
    if (name === "list_resources") {
      if (!schemas.list_resources.safeParse(input).success) return toolError("Invalid arguments");
      const readable = this.names(user, allowed, name);
      return success(this.service.listResources(user).filter(r => readable.includes(r.name)).map(r => ({
        ...r, actions: user.writeAllowed ? r.actions : {},
        operations: (Object.keys(schemas) as ToolName[]).filter(t => t !== "list_resources" && this.names(user, allowed, t).includes(r.name))
      })));
    }
    const parsed = schemas[name].safeParse(input);
    if (!parsed.success) return toolError("Invalid arguments");
    const args = parsed.data as { resource: string; id: string; data: Record<string, unknown>; action: string; input?: Record<string, unknown>; page?: number; limit?: number; search?: string; sort?: string };
    if (!this.names(user, allowed, name).includes(args.resource)) return toolError("Resource or operation not permitted");
    try {
      switch (name) {
        case "list_records": return success(await this.service.list(args.resource, { page: args.page ?? 1, limit: args.limit ?? 10, search: args.search, sort: args.sort }, user));
        case "get_record": return success(await this.service.get(args.resource, args.id, user));
        case "create_record": return success(await this.service.create(args.resource, args.data, user));
        case "update_record": return success(await this.service.update(args.resource, args.id, args.data, user));
        case "delete_record": return success(await this.service.delete(args.resource, args.id, user));
        case "run_action": {
          const actions = resources.find(r => r.name === args.resource)?.actions;
          if (!actions || !Object.hasOwn(actions, args.action) || !actions[args.action]?.handler || !has(user, actions[args.action]?.permission)) return toolError("Action not permitted");
          return success(await this.service.action(args.resource, args.id, args.action, user, args.input ?? {}));
        }
      }
    } catch (error) {
      const status = error instanceof HttpException ? error.getStatus() : 500;
      return toolError(status === 403 ? "Operation not permitted" : status === 404 ? "Record or action not found" : status < 500 ? "Request rejected by resource validation" : "Operation failed; verify current record state before retrying");
    }
  }
}
