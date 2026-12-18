import { beforeAll, expect, it } from "vitest";
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT, type JWTVerifyGetKey } from "jose";
import { verifyMcpToken, type McpConfig } from "./mcp-auth";

const config: McpConfig = { resource: "https://admin.example/mcp", origin: "https://admin.example", host: "admin.example", issuer: "https://issuer.example", jwks: "https://issuer.example/keys", resources: ["products"], write: true };
let keys: JWTVerifyGetKey;
let sign: (options?: { audience?: string; scope?: string; typ?: string; expires?: number }) => Promise<string>;
beforeAll(async () => {
  const pair = await generateKeyPair("RS256");
  keys = createLocalJWKSet({ keys: [{ ...await exportJWK(pair.publicKey), kid: "test", alg: "RS256" }] });
  sign = (options = {}) => new SignJWT({ scope: options.scope ?? "mcp.read" }).setProtectedHeader({ alg: "RS256", kid: "test", typ: options.typ ?? "at+jwt" })
    .setIssuer(config.issuer).setAudience(options.audience ?? config.resource).setSubject("subject").setExpirationTime(options.expires ?? "5m").sign(pair.privateKey);
});
it("requires a signed audience-bound access token with an enabled scope", async () => {
  expect(await verifyMcpToken(await sign(), config, keys)).toEqual({ subject: "subject", read: true, write: false });
  await expect(verifyMcpToken(await sign({ audience: "https://other.example" }), config, keys)).rejects.toThrow();
  await expect(verifyMcpToken(await sign({ typ: "JWT" }), config, keys)).rejects.toThrow();
  await expect(verifyMcpToken(await sign({ expires: 1 }), config, keys)).rejects.toThrow();
  await expect(verifyMcpToken(await sign({ scope: "admin" }), config, keys)).rejects.toThrow();
  await expect(verifyMcpToken(await sign({ scope: "mcp.write" }), { ...config, write: false }, keys)).rejects.toThrow();
});
