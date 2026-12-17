import { CanActivate, ExecutionContext, ForbiddenException, Inject, Injectable, NotFoundException, ServiceUnavailableException, UnauthorizedException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Request, Response } from "express";
import { PrismaService } from "../common/prisma.service";
import type { UserContext } from "../admin/resource-policy";

export const READ_SCOPE = "openadmin:mcp";
export const WRITE_SCOPE = "openadmin:mcp:write";
export type McpPrincipal = UserContext & { realm: "admin"; writeAllowed: boolean };
export type McpRequest = Request & { user: McpPrincipal };
type Settings = {
  resource: string; issuer: string; introspection: string; clientId: string; secret: string;
  origins: Set<string>; resources: Set<string>; writes: boolean; metadata: string;
};

@Injectable()
export class McpSettings {
  constructor(@Inject(ConfigService) private readonly config: ConfigService) {}
  read(): Settings {
    const env = (key: string) => this.config.get<string>(key)?.trim() ?? "";
    if (env("OPENADMIN_MCP_ENABLED") !== "1") throw new NotFoundException();
    const invalid = () => new ServiceUnavailableException("MCP configuration unavailable");
    const https = (value: string) => {
      try {
        const u = new URL(value);
        if (u.protocol !== "https:" || u.username || u.password || u.search || u.hash || value !== u.href && value !== u.href.replace(/\/$/, "")) throw invalid();
        return u;
      } catch { throw invalid(); }
    };
    const resource = https(env("OPENADMIN_MCP_RESOURCE_URL"));
    const issuer = env("OPENADMIN_MCP_ISSUER");
    https(issuer);
    const introspection = https(env("OPENADMIN_MCP_INTROSPECTION_URL"));
    const clientId = env("OPENADMIN_MCP_INTROSPECTION_CLIENT_ID");
    const secret = env("OPENADMIN_MCP_INTROSPECTION_CLIENT_SECRET");
    const resources = new Set(env("OPENADMIN_MCP_RESOURCES").split(",").map(s => s.trim()).filter(Boolean));
    const origins = new Set([resource.origin, ...env("OPENADMIN_MCP_ALLOWED_ORIGINS").split(",").map(s => s.trim()).filter(Boolean)]);
    for (const origin of origins) if (https(origin).origin !== origin) throw invalid();
    if (resource.pathname !== "/mcp" || !clientId || !secret || !resources.size ||
        [...resources].some(name => !/^[a-zA-Z0-9_-]{1,128}$/.test(name))) throw invalid();
    return { resource: resource.href, issuer, introspection: introspection.href, clientId, secret, origins, resources,
      writes: env("OPENADMIN_MCP_WRITE_ENABLED") === "1",
      metadata: resource.origin + "/.well-known/oauth-protected-resource/mcp" };
  }
}

function object(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
export function validAccessClaims(value: unknown, settings: Pick<Settings, "issuer" | "resource">, now: number) {
  if (!object(value) || value.active !== true || value.iss !== settings.issuer ||
      typeof value.sub !== "string" || !value.sub || value.sub.length > 512 ||
      typeof value.token_type !== "string" || value.token_type.toLowerCase() !== "bearer" ||
      typeof value.exp !== "number" || !Number.isSafeInteger(value.exp) || value.exp <= now ||
      (value.nbf !== undefined && (typeof value.nbf !== "number" || !Number.isSafeInteger(value.nbf) || value.nbf > now)) ||
      !(value.aud === settings.resource || Array.isArray(value.aud) && value.aud.length === 1 && value.aud[0] === settings.resource) ||
      typeof value.scope !== "string") return null;
  return { subject: value.sub, scopes: new Set(value.scope.split(/\s+/).filter(Boolean)) };
}
function formEncode(s: string) { return new URLSearchParams({ v: s }).toString().slice(2); }

@Injectable()
export class McpAuthGuard implements CanActivate {
  constructor(@Inject(McpSettings) private readonly settings: McpSettings,
    @Inject(PrismaService) private readonly prisma: PrismaService) {}
  async canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest<McpRequest>();
    const res = context.switchToHttp().getResponse<Response>();
    const settings = this.settings.read();
    res.setHeader("Cache-Control", "no-store");
    if (req.headers.origin !== undefined && !settings.origins.has(req.headers.origin)) throw new ForbiddenException("Origin not allowed");
    const denied = () => {
      res.setHeader("WWW-Authenticate", 'Bearer realm="openadmin-mcp", resource_metadata="' + settings.metadata + '", scope="' + READ_SCOPE + '", error="invalid_token"');
      return new UnauthorizedException("MCP access token required or invalid");
    };
    const header = req.headers.authorization;
    if (!header) {
      res.setHeader("WWW-Authenticate", 'Bearer realm="openadmin-mcp", resource_metadata="' + settings.metadata + '", scope="' + READ_SCOPE + '"');
      throw new UnauthorizedException("MCP access token required");
    }
    const match = /^Bearer ([A-Za-z0-9._~+/-]+=*)$/i.exec(header);
    const token = match?.[1];
    if (!token || token.length > 8192 || token.startsWith("oajs_")) throw denied();
    let claims: unknown;
    try {
      const credentials = Buffer.from(formEncode(settings.clientId) + ":" + formEncode(settings.secret)).toString("base64");
      const response = await fetch(settings.introspection, {
        method: "POST", redirect: "error", signal: AbortSignal.timeout(5000),
        headers: { Authorization: "Basic " + credentials, "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
        body: new URLSearchParams({ token, token_type_hint: "access_token" })
      });
      if (!response.ok) throw new Error("Introspection unavailable");
      claims = await response.json();
    } catch { throw new ServiceUnavailableException("MCP authorization service unavailable"); }
    const validated = validAccessClaims(claims, settings, Math.floor(Date.now() / 1000));
    if (!validated) throw denied();
    if (!validated.scopes.has(READ_SCOPE)) {
      res.setHeader("WWW-Authenticate", 'Bearer error="insufficient_scope", scope="' + READ_SCOPE + '", resource_metadata="' + settings.metadata + '"');
      throw new ForbiddenException("Missing MCP scope");
    }
    // Match the same pre-linked identity convention as AuthService.loginWithOidcProfile.
    const oidcKey = settings.issuer.replace(/\/$/, "") + "::" + validated.subject;
    const user = await this.prisma.user.findFirst({
      where: { oidcKey, status: "active" },
      include: { roles: { include: { role: { include: { permissions: { include: { permission: true } } } } } } }
    });
    const roles = user?.roles.filter(r => r.role.realm === "admin") ?? [];
    if (!user || user.status !== "active" || !roles.length) throw new ForbiddenException("Linked admin account required");
    req.user = { id: user.id, email: user.email, realm: "admin",
      permissions: roles.flatMap(r => r.role.permissions.map(p => p.permission.name)),
      writeAllowed: settings.writes && validated.scopes.has(WRITE_SCOPE) };
    return true;
  }
}
