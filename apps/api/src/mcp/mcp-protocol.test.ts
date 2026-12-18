import { afterEach, expect, it, vi } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { createMcpServer } from "./mcp-tools";
import { McpController } from "./mcp.controller";
import type { McpConfig } from "./mcp-auth";

const config: McpConfig = { resource: "https://admin.example/mcp", origin: "https://admin.example", host: "admin.example", issuer: "https://issuer.example", jwks: "https://issuer.example/keys", resources: ["products", "users"], write: true };
const resources = {
  listResources: vi.fn(() => [{ name: "products", label: "Products", permissions: { read: "products.read", update: "products.update" }, fields: {} }, { name: "users", label: "Users", permissions: { read: "users.read" }, fields: {} }]),
  list: vi.fn(async () => ({ data: [] })), get: vi.fn(async () => ({ id: "p1" })), update: vi.fn(async () => ({ ok: true })), create: vi.fn(), delete: vi.fn()
};
afterEach(() => { vi.clearAllMocks(); vi.unstubAllEnvs(); });
async function connect(permissions: string[], write: boolean) {
  const server = createMcpServer(resources as never, { id: "actor", email: "actor@example.test", permissions, read: true, write }, config);
  const client = new Client({ name: "test", version: "1" });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  await server.connect(serverTransport); await client.connect(clientTransport);
  return { client, close: async () => { await client.close(); await server.close(); } };
}
it("exposes scoped reads and denies sensitive resources and writes without permission", async () => {
  const { client, close } = await connect(["products.read", "users.read"], false);
  try {
    const tools = await client.listTools();
    expect(tools.tools.map(t => t.name)).not.toContain("update_record");
    expect(await client.callTool({ name: "get_record", arguments: { resource: "users", id: "u1" } })).toMatchObject({ isError: true });
    expect(await client.callTool({ name: "get_record", arguments: { resource: "products", id: "p1" } })).toMatchObject({ content: [{ type: "text" }] });
    expect(resources.get).toHaveBeenCalledWith("products", "p1", expect.objectContaining({ id: "actor", permissions: ["products.read", "users.read"] }));
  } finally { await close(); }
});
it("requires both OAuth write scope and the resource permission", async () => {
  const { client, close } = await connect(["products.read"], true);
  try {
    expect(await client.callTool({ name: "update_record", arguments: { resource: "products", id: "p1", data: { name: "New" } } })).toMatchObject({ isError: true });
    expect(resources.update).not.toHaveBeenCalled();
  } finally { await close(); }
});
it("publishes protected resource metadata only when enabled", () => {
  vi.stubEnv("OPENADMIN_MCP_ENABLED", "0");
  const controller = new McpController({} as never, resources as never);
  expect(() => controller.metadata()).toThrow();
  vi.stubEnv("OPENADMIN_MCP_ENABLED", "1"); vi.stubEnv("OPENADMIN_MCP_URL", config.resource);
  vi.stubEnv("OPENADMIN_MCP_ISSUER", config.issuer); vi.stubEnv("OPENADMIN_MCP_JWKS_URL", config.jwks);
  expect(controller.metadata()).toMatchObject({ resource: config.resource, authorization_servers: [config.issuer] });
});
