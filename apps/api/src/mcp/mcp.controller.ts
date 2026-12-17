import { Controller, Delete, Get, Inject, Post, Req, Res, UseGuards } from "@nestjs/common";
import type { Response } from "express";
import { McpAuthGuard, McpSettings, READ_SCOPE, WRITE_SCOPE, type McpRequest } from "./mcp-auth";
import { McpTools } from "./mcp-tools";

const versions = ["2025-11-25", "2025-06-18", "2025-03-26"];
function object(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function error(res: Response, id: string | number | null, code: number, message: string, status = 200) {
  return res.status(status).json({ jsonrpc: "2.0", id, error: { code, message } });
}

@Controller()
export class McpMetadataController {
  constructor(@Inject(McpSettings) private readonly settings: McpSettings) {}
  @Get([".well-known/oauth-protected-resource/mcp", ".well-known/oauth-protected-resource"])
  metadata(@Res() res: Response) {
    const s = this.settings.read();
    return res.setHeader("Cache-Control", "no-store").json({
      resource: s.resource, authorization_servers: [s.issuer],
      scopes_supported: s.writes ? [READ_SCOPE, WRITE_SCOPE] : [READ_SCOPE],
      bearer_methods_supported: ["header"], resource_name: "OpenAdminJS"
    });
  }
}

@Controller("mcp")
@UseGuards(McpAuthGuard)
export class McpController {
  constructor(@Inject(McpTools) private readonly tools: McpTools, @Inject(McpSettings) private readonly settings: McpSettings) {}
  @Get()
  unsupportedGet(@Res() res: Response) { return res.setHeader("Allow", "POST").status(405).end(); }
  @Delete()
  unsupportedDelete(@Res() res: Response) { return res.setHeader("Allow", "POST").status(405).end(); }

  @Post()
  async handle(@Req() req: McpRequest, @Res() res: Response) {
    // Stateless JSON response mode. No unsolicited SSE, session IDs or batching.
    if (!req.is("application/json")) return error(res, null, -32600, "Expected application/json", 415);
    const protocol = req.headers["mcp-protocol-version"];
    if (protocol !== undefined && (typeof protocol !== "string" || !versions.includes(protocol))) return error(res, null, -32600, "Unsupported protocol version", 400);
    const body: unknown = req.body;
    try {
      if (Buffer.byteLength(JSON.stringify(body ?? null)) > 65536) return error(res, null, -32600, "Request too large", 413);
    } catch { return error(res, null, -32600, "Invalid request body", 400); }
    if (!object(body) || body.jsonrpc !== "2.0" || typeof body.method !== "string" ||
        (body.id !== undefined && typeof body.id !== "string" && !(typeof body.id === "number" && Number.isSafeInteger(body.id))) ||
        (body.params !== undefined && !object(body.params))) return error(res, null, -32600, "Invalid request", 400);
    if (body.id === undefined) return res.status(202).end(); // notifications never execute tools
    const id = body.id as string | number;
    const params = object(body.params) ? body.params : {};
    const allowed = this.settings.read().resources;
    const result = (value: unknown) => res.status(200).json({ jsonrpc: "2.0", id, result: value });
    switch (body.method) {
      case "initialize":
        if (typeof params.protocolVersion !== "string" || !object(params.clientInfo) || !object(params.capabilities)) return error(res, id, -32602, "Invalid initialize parameters");
        return result({ protocolVersion: versions.includes(params.protocolVersion) ? params.protocolVersion : versions[0],
          capabilities: { tools: {} }, serverInfo: { name: "openadminjs", version: "0.1.0" } });
      case "ping": return result({});
      case "tools/list": return result({ tools: this.tools.list(req.user, allowed) });
      case "tools/call":
        if (typeof params.name !== "string" || (params.arguments !== undefined && !object(params.arguments))) return error(res, id, -32602, "Invalid tool parameters");
        return result(await this.tools.call(params.name, params.arguments ?? {}, req.user, allowed));
      default: return error(res, id, -32601, "Method not found");
    }
  }
}
