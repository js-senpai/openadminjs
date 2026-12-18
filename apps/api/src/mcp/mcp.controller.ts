import { All, Controller, Get, Inject, NotFoundException, Req, Res } from "@nestjs/common";
import type { Request, Response } from "express";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { AdminResourceService } from "../admin/admin-resource.service";
import { McpAuthService, mcpConfig } from "./mcp-auth";
import { createMcpServer } from "./mcp-tools";

@Controller()
export class McpController {
  constructor(@Inject(McpAuthService) private readonly auth: McpAuthService, @Inject(AdminResourceService) private readonly resources: AdminResourceService) {}
  private config() { const config = mcpConfig(); if (!config) throw new NotFoundException(); return config; }
  @Get([".well-known/oauth-protected-resource", ".well-known/oauth-protected-resource/mcp"])
  metadata() {
    const c = this.config();
    return { resource: c.resource, authorization_servers: [c.issuer], scopes_supported: c.write ? ["mcp.read", "mcp.write"] : ["mcp.read"], bearer_methods_supported: ["header"] };
  }
  @All("mcp")
  async handle(@Req() req: Request, @Res() res: Response) {
    const c = this.config();
    res.setHeader("Cache-Control", "no-store");
    if (req.get("host") !== c.host || (req.get("origin") && req.get("origin") !== c.origin)) return res.status(403).json({ error: "Origin or host not allowed" });
    let user;
    try { user = await this.auth.authenticate(req.get("authorization"), c); }
    catch (error) {
      if (!(error instanceof Error) || !("getStatus" in error) || (error as { getStatus(): number }).getStatus() !== 401) throw error;
      res.setHeader("WWW-Authenticate", `Bearer resource_metadata="${c.origin}/.well-known/oauth-protected-resource/mcp", scope="${c.write ? "mcp.read mcp.write" : "mcp.read"}"`);
      return res.status(401).json({ error: "invalid_token" });
    }
    if (req.method !== "POST") return res.setHeader("Allow", "POST").status(405).end();
    if (Buffer.byteLength(JSON.stringify(req.body ?? null)) > 65536) return res.status(413).json({ error: "Request too large" });
    const server = createMcpServer(this.resources, user, c);
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
    res.on("close", () => { void server.close(); });
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  }
}
