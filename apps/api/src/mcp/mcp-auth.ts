import { Injectable, UnauthorizedException } from "@nestjs/common";
import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from "jose";
import { PrismaService } from "../common/prisma.service";
import { Inject } from "@nestjs/common";

function secureUrl(value: string): URL {
  const url = new URL(value);
  const local = ["development", "test"].includes(process.env.NODE_ENV ?? "") && url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if ((url.protocol !== "https:" && !local) || url.username || url.password || url.search || url.hash) throw new Error("Invalid MCP URL configuration");
  return url;
}
export function mcpConfig() {
  if (process.env.OPENADMIN_MCP_ENABLED !== "1") return null;
  const resource = secureUrl(process.env.OPENADMIN_MCP_URL ?? "");
  const issuer = secureUrl(process.env.OPENADMIN_MCP_ISSUER ?? "");
  const jwks = secureUrl(process.env.OPENADMIN_MCP_JWKS_URL ?? "");
  if (resource.pathname !== "/mcp") throw new Error("MCP URL must end in /mcp");
  const resources = [...new Set((process.env.OPENADMIN_MCP_RESOURCES ?? "").split(",").map(x => x.trim()).filter(Boolean))];
  const write = process.env.OPENADMIN_MCP_WRITE === "1";
  return { resource: resource.href, origin: resource.origin, host: resource.host, issuer: (process.env.OPENADMIN_MCP_ISSUER ?? "").trim(), jwks: jwks.href, resources, write };
}
export type McpConfig = NonNullable<ReturnType<typeof mcpConfig>>;
export async function verifyMcpToken(token: string, config: McpConfig, keys: JWTVerifyGetKey) {
  const { payload, protectedHeader } = await jwtVerify(token, keys, { issuer: config.issuer, audience: config.resource, algorithms: ["RS256", "ES256"], requiredClaims: ["sub", "exp"] });
  if (protectedHeader.typ !== "at+jwt" || typeof payload.sub !== "string" || !payload.sub || payload.sub.length > 255 || typeof payload.scope !== "string") throw new Error("Invalid access token");
  const scopes = new Set(payload.scope.split(/\s+/));
  if (!scopes.has("mcp.read") && !(config.write && scopes.has("mcp.write"))) throw new Error("Missing scope");
  return { subject: payload.sub, read: scopes.has("mcp.read"), write: config.write && scopes.has("mcp.write") };
}

@Injectable()
export class McpAuthService {
  private keys?: { url: string; resolver: JWTVerifyGetKey };
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}
  async authenticate(header: string | undefined, config: McpConfig) {
    const denied = () => new UnauthorizedException("Invalid MCP access token");
    if (!header?.startsWith("Bearer ") || header.length > 16384) throw denied();
    let identity;
    try {
      if (this.keys?.url !== config.jwks) this.keys = { url: config.jwks, resolver: createRemoteJWKSet(new URL(config.jwks), { timeoutDuration: 5000 }) };
      identity = await verifyMcpToken(header.slice(7), config, this.keys.resolver);
    } catch { throw denied(); }
    const user = await this.prisma.user.findUnique({ where: { oidcKey: config.issuer.replace(/\/$/, "") + "::" + identity.subject }, include: { roles: { include: { role: { include: { permissions: { include: { permission: true } } } } } } } });
    const roles = user?.roles.filter(entry => entry.role.realm === "admin") ?? [];
    if (!user || user.status !== "active" || !roles.length) throw denied();
    return { id: user.id, email: user.email, permissions: roles.flatMap(entry => entry.role.permissions.map(p => p.permission.name)), read: identity.read, write: identity.write };
  }
}
