import { HttpException } from "@nestjs/common";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { AdminResourceService } from "../admin/admin-resource.service";
import { hasExactPermission } from "../common/permission-policy";
import type { McpConfig } from "./mcp-auth";

export type McpPrincipal = { id: string; email: string; permissions: string[]; read: boolean; write: boolean };
const sensitive = new Set(["users", "api-tokens", "settings", "audit-logs", "job-logs", "webhook-logs", "notifications", "files"]);
const name = z.string().regex(/^[A-Za-z0-9_-]{1,128}$/);
const data = z.record(z.string().max(128), z.unknown());
const readHints = { readOnlyHint: true, destructiveHint: false, openWorldHint: false };
const writeHints = { readOnlyHint: false, destructiveHint: true, openWorldHint: false };

export function createMcpServer(resources: AdminResourceService, user: McpPrincipal, config: McpConfig) {
  const server = new McpServer({ name: "OpenAdminJS", version: "1.0.0" });
  const visible = resources.listResources(user).filter(r => !sensitive.has(r.name) && config.resources.includes(r.name));
  function allowed(resource: string, action: "read" | "create" | "update" | "delete") {
    const entry = visible.find(r => r.name === resource);
    if (!entry || !entry.permissions[action] || !hasExactPermission(user.permissions, entry.permissions[action]!) ||
        (action === "read" ? !user.read : !user.write || !config.write)) throw new HttpException("Permission denied", 403);
  }
  async function result(work: () => unknown | Promise<unknown>) {
    try {
      const text = JSON.stringify(await work());
      if (!text || Buffer.byteLength(text) > 262144) return { isError: true, content: [{ type: "text" as const, text: "Result exceeds the response limit" }] };
      return { content: [{ type: "text" as const, text }] };
    } catch (error) {
      const status = error instanceof HttpException ? error.getStatus() : 500;
      return { isError: true, content: [{ type: "text" as const, text: `Resource operation failed (${status})` }] };
    }
  }
  if (user.read) {
    server.registerTool("list_resources", { description: "List accessible resources and their permitted operations.", annotations: readHints }, () => result(() => visible.map(r => ({ name: r.name, label: r.label, permissions: r.permissions, fields: r.fields }))));
    server.registerTool("list_records", { description: "List records in an accessible resource.", inputSchema: z.object({ resource: name, page: z.number().int().min(1).max(100000).optional(), limit: z.number().int().min(1).max(100).optional(), search: z.string().max(256).optional(), sort: z.string().max(128).optional() }), annotations: readHints }, args => result(() => {
      allowed(args.resource, "read");
      return resources.list(args.resource, { ...args, resource: undefined }, user);
    }));
    server.registerTool("get_record", { description: "Read one accessible record.", inputSchema: z.object({ resource: name, id: name }), annotations: readHints }, args => result(() => {
      allowed(args.resource, "read"); return resources.get(args.resource, args.id, user);
    }));
  }
  if (user.write && config.write) {
    server.registerTool("create_record", { description: "Create a record in an authorized resource.", inputSchema: z.object({ resource: name, data }), annotations: { ...writeHints, destructiveHint: false } }, args => result(() => {
      allowed(args.resource, "create"); return resources.create(args.resource, args.data, user);
    }));
    server.registerTool("update_record", { description: "Update fields on an authorized record.", inputSchema: z.object({ resource: name, id: name, data }), annotations: writeHints }, args => result(() => {
      allowed(args.resource, "update"); return resources.update(args.resource, args.id, args.data, user);
    }));
    server.registerTool("delete_record", { description: "Permanently delete an authorized record.", inputSchema: z.object({ resource: name, id: name }), annotations: writeHints }, args => result(() => {
      allowed(args.resource, "delete"); return resources.delete(args.resource, args.id, user);
    }));
  }
  return server;
}
