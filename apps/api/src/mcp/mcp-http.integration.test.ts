import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { Module } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { exportJWK, generateKeyPair, SignJWT } from "jose";
import { expect, it, vi } from "vitest";
import { AdminResourceService } from "../admin/admin-resource.service";
import { PrismaService } from "../common/prisma.service";
import { McpAuthService } from "./mcp-auth";
import { McpController } from "./mcp.controller";

it.skipIf(process.env.OPENADMIN_MCP_HTTP_TEST !== "1")("connects over Streamable HTTP with OAuth and rechecks the live role", async () => {
  const pair = await generateKeyPair("RS256");
  const jwk = { ...await exportJWK(pair.publicKey), kid: "test", alg: "RS256" };
  const issuerServer = createServer((_req, res) => { res.setHeader("content-type", "application/json"); res.end(JSON.stringify({ keys: [jwk] })); });
  await new Promise<void>(resolve => issuerServer.listen(0, "127.0.0.1", resolve));
  const issuer = `http://127.0.0.1:${(issuerServer.address() as AddressInfo).port}`;
  const role = { realm: "admin", permissions: [{ permission: { name: "products.read" } }] };
  const user = { id: "actor", email: "actor@example.test", status: "active", roles: [{ role }] };
  const findUnique = vi.fn(async ({ where }: { where: { oidcKey: string } }) =>
    where.oidcKey === issuer + "::subject" ? user : null);
  const resources = { listResources: () => [{ name: "products", label: "Products", permissions: { read: "products.read", update: "products.update" }, fields: {} }], get: vi.fn(async () => ({ id: "p1" })), update: vi.fn() };
  @Module({ controllers: [McpController], providers: [McpAuthService, { provide: PrismaService, useValue: { user: { findUnique } } }, { provide: AdminResourceService, useValue: resources }] })
  class FixtureModule {}
  const app = await NestFactory.create(FixtureModule, { logger: false });
  let client: Client | undefined;
  try {
    await app.listen(0, "127.0.0.1");
    const origin = await app.getUrl();
    const resource = origin + "/mcp";
    vi.stubEnv("NODE_ENV", "test"); vi.stubEnv("OPENADMIN_MCP_ENABLED", "1"); vi.stubEnv("OPENADMIN_MCP_WRITE", "1");
    vi.stubEnv("OPENADMIN_MCP_URL", resource); vi.stubEnv("OPENADMIN_MCP_ISSUER", issuer);
    vi.stubEnv("OPENADMIN_MCP_JWKS_URL", issuer + "/keys"); vi.stubEnv("OPENADMIN_MCP_RESOURCES", "products");
    const token = await new SignJWT({ scope: "mcp.read mcp.write" }).setProtectedHeader({ alg: "RS256", kid: "test", typ: "at+jwt" })
      .setIssuer(issuer).setAudience(resource).setSubject("subject").setExpirationTime("5m").sign(pair.privateKey);
    const unauthorized = await fetch(resource, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
    expect(unauthorized.status).toBe(401);
    expect(unauthorized.headers.get("www-authenticate")).toContain("resource_metadata=");
    const metadata = await fetch(origin + "/.well-known/oauth-protected-resource/mcp");
    expect(await metadata.json()).toMatchObject({ resource, authorization_servers: [issuer] });
    const blocked = await fetch(resource, { method: "POST", headers: { origin: "https://evil.example", authorization: "Bearer " + token } });
    expect(blocked.status).toBe(403);
    client = new Client({ name: "fixture", version: "1" });
    await client.connect(new StreamableHTTPClientTransport(new URL(resource), { requestInit: { headers: { authorization: "Bearer " + token } } }));
    expect(findUnique).toHaveBeenCalledWith(expect.objectContaining({ where: { oidcKey: issuer + "::subject" } }));
    expect(await client.callTool({ name: "get_record", arguments: { resource: "products", id: "p1" } })).toMatchObject({ content: [{ type: "text" }] });
    expect(await client.callTool({ name: "update_record", arguments: { resource: "products", id: "p1", data: { name: "X" } } })).toMatchObject({ isError: true });
    expect(resources.update).not.toHaveBeenCalled();
    user.status = "blocked";
    await expect(client.listTools()).rejects.toThrow();
  } finally {
    await client?.close(); await app.close();
    await new Promise<void>((resolve, reject) => issuerServer.close(error => error ? reject(error) : resolve()));
    vi.unstubAllEnvs();
  }
}, 30000);
