import { afterEach, describe, expect, it, vi } from "vitest";
import { ForbiddenException, NotFoundException, UnauthorizedException, ServiceUnavailableException } from "@nestjs/common";
import { McpAuthGuard, McpSettings, READ_SCOPE, WRITE_SCOPE, validAccessClaims, type McpPrincipal } from "./mcp-auth";
import { McpTools } from "./mcp-tools";
import { McpController, McpMetadataController } from "./mcp.controller";
import { AdminResourceService } from "../admin/admin-resource.service";

const resource = "https://admin.example.test/mcp";
const issuer = "https://identity.example.test";
const claims = () => ({ active: true, iss: issuer, aud: resource, sub: "subject-1", token_type: "Bearer", exp: Math.floor(Date.now() / 1000) + 60, scope: READ_SCOPE + " " + WRITE_SCOPE });
const config = (overrides: Record<string,string> = {}) => {
  const values: Record<string,string> = {
    OPENADMIN_MCP_ENABLED: "1", OPENADMIN_MCP_RESOURCE_URL: resource, OPENADMIN_MCP_ISSUER: issuer,
    OPENADMIN_MCP_INTROSPECTION_URL: issuer + "/introspect",
    OPENADMIN_MCP_INTROSPECTION_CLIENT_ID: "test-client", OPENADMIN_MCP_INTROSPECTION_CLIENT_SECRET: "test-fixture",
    OPENADMIN_MCP_RESOURCES: "posts,notifications,api-tokens,users", OPENADMIN_MCP_WRITE_ENABLED: "1", ...overrides
  };
  return new McpSettings({ get: (name: string) => values[name] } as never);
};
const principal = (permissions: string[], writeAllowed = true): McpPrincipal => ({ id: "u1", realm: "admin", permissions, writeAllowed });
const user = (realm = "admin", permissions = ["posts.read"]) => ({ id: "u1", email: "user@example.test", status: "active", roles: [{ role: { realm, permissions: permissions.map(name => ({ permission: { name } })) } }] });
function response() {
  const res = { setHeader: vi.fn(), status: vi.fn(), json: vi.fn(), end: vi.fn() };
  res.setHeader.mockReturnValue(res); res.status.mockReturnValue(res); res.json.mockReturnValue(res); res.end.mockReturnValue(res);
  return res;
}
function guardContext(authorization?: string, origin?: string) {
  const req: { headers: Record<string, string | undefined>; user?: McpPrincipal } = { headers: { authorization, origin } };
  const res = response();
  const ctx = { switchToHttp: () => ({ getRequest: () => req, getResponse: () => res }) };
  return { ctx, req, res };
}
function introspect(value: unknown) {
  const mock = vi.fn().mockResolvedValue({ ok: true, json: async () => value });
  vi.stubGlobal("fetch", mock);
  return mock;
}
afterEach(() => vi.unstubAllGlobals());

describe("AC-01 MCP configuration and discovery", () => {
  it("is disabled by default and rejects insecure origins", () => {
    expect(() => config({ OPENADMIN_MCP_ENABLED: "" }).read()).toThrow(NotFoundException);
    expect(() => config({ OPENADMIN_MCP_RESOURCE_URL: "http://admin.example.test/mcp" }).read()).toThrow(ServiceUnavailableException);
    expect(() => config({ OPENADMIN_MCP_INTROSPECTION_URL: "https://user:pass@identity.example.test/introspect" }).read()).toThrow(ServiceUnavailableException);
  });
  it("provides resource metadata and advertises OAuth on a missing token", async () => {
    const settings = config();
    const metadata = response();
    new McpMetadataController(settings).metadata(metadata as never);
    expect(metadata.json).toHaveBeenCalledWith(expect.objectContaining({ resource, authorization_servers: [issuer], scopes_supported: [READ_SCOPE, WRITE_SCOPE] }));
    const { ctx, res } = guardContext();
    const findFirst = vi.fn();
    const guard = new McpAuthGuard(settings, { user: { findFirst } } as never);
    await expect(guard.canActivate(ctx as never)).rejects.toBeInstanceOf(UnauthorizedException);
    expect(res.setHeader).toHaveBeenCalledWith("WWW-Authenticate", expect.stringContaining("/.well-known/oauth-protected-resource/mcp"));
    expect(findFirst).not.toHaveBeenCalled();
  });
  it("rejects an untrusted browser origin before introspection", async () => {
    const fetch = introspect(claims());
    const { ctx } = guardContext("Bearer sample", "https://untrusted.example.test");
    await expect(new McpAuthGuard(config(), {} as never).canActivate(ctx as never)).rejects.toBeInstanceOf(ForbiddenException);
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe("AC-02 OAuth token validation and live role intersection", () => {
  it.each([{ active: false }, { aud: "https://other.example.test/mcp" }, { aud: [resource, "other"] }, { iss: "https://other.example.test" }, { exp: 1 }, { sub: "" }, { token_type: "refresh_token" }, { nbf: 9_999_999_999 }])("rejects invalid claims %j", override => {
    expect(validAccessClaims({ ...claims(), ...override }, { resource, issuer }, Math.floor(Date.now() / 1000))).toBeNull();
  });
  it("checks token and roles again for each request; only admin grants survive", async () => {
    const fetch = introspect(claims());
    const findFirst = vi.fn().mockResolvedValueOnce({ ...user(), roles: [...user().roles, ...user("public", ["*"]).roles] }).mockResolvedValueOnce(user("public", ["*"]));
    const guard = new McpAuthGuard(config(), { user: { findFirst } } as never);
    const first = guardContext("Bearer sample");
    await expect(guard.canActivate(first.ctx as never)).resolves.toBe(true);
    expect(first.req.user).toEqual(expect.objectContaining({ id: "u1", permissions: ["posts.read"], writeAllowed: true }));
    expect(findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { oidcKey: issuer + "::subject-1", status: "active" } }));
    await expect(guard.canActivate(guardContext("Bearer sample").ctx as never)).rejects.toBeInstanceOf(ForbiddenException);
    expect(fetch).toHaveBeenCalledTimes(2);
  });
  it("rejects revoked, unlinked, inactive and scope-less identities; does not accept personal tokens", async () => {
    const findFirst = vi.fn().mockResolvedValue(null);
    const guard = new McpAuthGuard(config(), { user: { findFirst } } as never);
    introspect({ ...claims(), active: false });
    await expect(guard.canActivate(guardContext("Bearer sample").ctx as never)).rejects.toBeInstanceOf(UnauthorizedException);
    introspect({ ...claims(), scope: WRITE_SCOPE });
    await expect(guard.canActivate(guardContext("Bearer sample").ctx as never)).rejects.toBeInstanceOf(ForbiddenException);
    expect(findFirst).not.toHaveBeenCalled();
    introspect(claims());
    await expect(guard.canActivate(guardContext("Bearer sample").ctx as never)).rejects.toBeInstanceOf(ForbiddenException);
    findFirst.mockResolvedValue({ ...user(), status: "blocked" });
    await expect(guard.canActivate(guardContext("Bearer sample").ctx as never)).rejects.toBeInstanceOf(ForbiddenException);
    await expect(guard.canActivate(guardContext("Bearer oajs_example").ctx as never)).rejects.toBeInstanceOf(UnauthorizedException);
  });
  it("requires both write scope and operator switch", async () => {
    introspect({ ...claims(), scope: READ_SCOPE });
    const first = guardContext("Bearer sample");
    await new McpAuthGuard(config(), { user: { findFirst: vi.fn().mockResolvedValue(user()) } } as never).canActivate(first.ctx as never);
    expect(first.req.user?.writeAllowed).toBe(false);
    introspect(claims());
    const second = guardContext("Bearer sample");
    await new McpAuthGuard(config({ OPENADMIN_MCP_WRITE_ENABLED: "0" }), { user: { findFirst: vi.fn().mockResolvedValue(user()) } } as never).canActivate(second.ctx as never);
    expect(second.req.user?.writeAllowed).toBe(false);
  });
  it("fails closed when the authorization service is unavailable", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("outage")));
    const findFirst = vi.fn();
    await expect(new McpAuthGuard(config(), { user: { findFirst } } as never).canActivate(guardContext("Bearer sample").ctx as never)).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(findFirst).not.toHaveBeenCalled();
  });
});

describe("AC-03/04 MCP resource service boundary", () => {
  const allow = new Set(["posts", "notifications", "users", "api-tokens"]);
  it("uses the existing service for field and ownership enforcement", async () => {
    const service = new AdminResourceService({
      user: { findUnique: vi.fn().mockResolvedValue({ id: "u2", email: "other@example.test", passwordHash: "hidden-fixture" }) },
      notification: { findUnique: vi.fn().mockResolvedValue({ id: "n1", userId: "u2", title: "Other" }) }
    } as never);
    const tools = new McpTools(service);
    const read = principal(["users.read", "notifications.read"]);
    const users = await tools.call("get_record", { resource: "users", id: "u2" }, read, allow);
    expect(JSON.stringify(users)).toContain("other@example.test");
    expect(JSON.stringify(users)).not.toContain("hidden-fixture");
    expect(await tools.call("get_record", { resource: "notifications", id: "n1" }, read, allow)).toMatchObject({ isError: true });
  });
  it("filters discovery and denies direct hidden or ungranted calls", async () => {
    const create = vi.fn().mockResolvedValue({ id: "p1" });
    const remove = vi.fn();
    const tools = new McpTools({ create, delete: remove } as never);
    const reader = principal(["posts.read"], false);
    const writer = principal(["posts.read", "posts.create"]);
    expect(tools.list(reader, allow).map(t => t.name)).toEqual(["list_resources", "list_records", "get_record"]);
    expect(tools.list(writer, allow).map(t => t.name)).toContain("create_record");
    expect(await tools.call("create_record", { resource: "posts", data: {} }, reader, allow)).toMatchObject({ isError: true });
    expect(await tools.call("create_record", { resource: "api-tokens", data: {} }, principal(["*"]), allow)).toMatchObject({ isError: true });
    expect(await tools.call("delete_record", { resource: "posts", id: "p1" }, writer, allow)).toMatchObject({ isError: true });
    expect(await tools.call("create_record", { resource: "posts", data: {} }, writer, new Set())).toMatchObject({ isError: true });
    expect(create).not.toHaveBeenCalled();
    expect(remove).not.toHaveBeenCalled();
    await tools.call("create_record", { resource: "posts", data: { title: "Example" } }, writer, allow);
    expect(create).toHaveBeenCalledWith("posts", { title: "Example" }, writer);
  });
  it("denies prototype keys and undeclared actions, bounds pagination", async () => {
    const action = vi.fn(); const list = vi.fn(); const create = vi.fn();
    const tools = new McpTools({ action, list, create } as never);
    const admin = principal(["*"]);
    expect(await tools.call("run_action", { resource: "posts", id: "p1", action: "constructor" }, admin, allow)).toMatchObject({ isError: true });
    expect(await tools.call("list_records", { resource: "posts", limit: 100 }, admin, allow)).toMatchObject({ isError: true });
    expect(await tools.call("create_record", JSON.parse('{"resource":"posts","data":{"__proto__":{"bad":true}}}'), admin, allow)).toMatchObject({ isError: true });
    expect(action).not.toHaveBeenCalled(); expect(list).not.toHaveBeenCalled(); expect(create).not.toHaveBeenCalled();
  });
});

describe("AC-05 stateless HTTP JSON-RPC", () => {
  it("negotiates supported protocols and never executes notification or batch calls", async () => {
    const call = vi.fn();
    const controller = new McpController({ call } as never, config());
    const res = response();
    const req = { is: () => true, headers: {}, user: principal(["*"]), body: { jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "test", version: "1" } } } };
    await controller.handle(req as never, res as never);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ result: expect.objectContaining({ protocolVersion: "2025-06-18" }) }));
    const notification = { jsonrpc: "2.0", method: "tools/call", params: { name: "delete_record" } };
    await controller.handle({ ...req, body: notification } as never, res as never);
    expect(res.status).toHaveBeenCalledWith(202);
    await controller.handle({ ...req, body: [notification] } as never, res as never);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(call).not.toHaveBeenCalled();
    controller.unsupportedGet(res as never);
    expect(res.status).toHaveBeenCalledWith(405);
  });
});
