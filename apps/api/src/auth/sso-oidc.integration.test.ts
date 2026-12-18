import { createHash, randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { createServer } from "node:https";
import type { AddressInfo } from "node:net";
import { exportJWK, generateKeyPair, SignJWT } from "jose";
import { expect, it, vi } from "vitest";
import { SsoOidcService } from "./sso-oidc.service";

it.skipIf(process.env.OPENADMIN_OIDC_HTTPS_TEST !== "1")("completes and validates an HTTPS OIDC code flow with PKCE", async () => {
  const key = readFileSync(process.env.OPENADMIN_OIDC_TEST_KEY!);
  const cert = readFileSync(process.env.OPENADMIN_OIDC_TEST_CERT!);
  const pair = await generateKeyPair("RS256");
  const jwk = { ...await exportJWK(pair.publicKey), kid: "fixture", alg: "RS256", use: "sig" };
  const secret = randomBytes(32).toString("hex");
  const codes = new Map<string, { nonce: string; challenge: string; badNonce: boolean }>();
  let issuer = "";
  let badNonce = false;
  const redirectUri = "https://admin.example.test/api/auth/oidc/callback";
  const server = createServer({ key, cert }, async (req, res) => {
    const url = new URL(req.url ?? "/", issuer);
    const json = (status: number, body: unknown) => {
      res.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(body));
    };
    try {
      if (url.pathname === "/.well-known/openid-configuration") return json(200, {
        issuer, authorization_endpoint: issuer + "/authorize", token_endpoint: issuer + "/token",
        jwks_uri: issuer + "/jwks", response_types_supported: ["code"], subject_types_supported: ["public"],
        id_token_signing_alg_values_supported: ["RS256"], token_endpoint_auth_methods_supported: ["client_secret_post"],
        code_challenge_methods_supported: ["S256"]
      });
      if (url.pathname === "/jwks") return json(200, { keys: [jwk] });
      if (url.pathname === "/authorize") {
        if (url.searchParams.get("redirect_uri") !== redirectUri || url.searchParams.get("code_challenge_method") !== "S256") return json(400, { error: "invalid_request" });
        const code = randomBytes(24).toString("hex");
        codes.set(code, { nonce: url.searchParams.get("nonce")!, challenge: url.searchParams.get("code_challenge")!, badNonce });
        const callback = new URL(redirectUri);
        callback.searchParams.set("code", code);
        callback.searchParams.set("state", url.searchParams.get("state")!);
        callback.searchParams.set("iss", issuer);
        res.writeHead(302, { location: callback.href }).end();
        return;
      }
      if (url.pathname === "/token" && req.method === "POST") {
        let body = "";
        for await (const chunk of req) {
          body += String(chunk);
          if (body.length > 8192) return json(413, {});
        }
        const params = new URLSearchParams(body);
        const code = params.get("code") ?? "";
        const entry = codes.get(code);
        const challenge = createHash("sha256").update(params.get("code_verifier") ?? "").digest("base64url");
        if (!entry || entry.challenge !== challenge || params.get("client_secret") !== secret ||
            params.get("client_id") !== "fixture" || params.get("redirect_uri") !== redirectUri) return json(400, { error: "invalid_grant" });
        codes.delete(code);
        const idToken = await new SignJWT({ nonce: entry.badNonce ? "wrong" : entry.nonce, email: "admin@example.test", email_verified: true })
          .setProtectedHeader({ alg: "RS256", kid: "fixture" }).setIssuer(issuer).setAudience("fixture")
          .setSubject("operator").setIssuedAt().setExpirationTime("5m").sign(pair.privateKey);
        return json(200, { access_token: randomBytes(24).toString("hex"), token_type: "Bearer", id_token: idToken });
      }
      json(404, {});
    } catch { json(500, { error: "server_error" }); }
  });
  await new Promise<void>((resolve, reject) => { server.once("error", reject); server.listen(0, "127.0.0.1", resolve); });
  issuer = "https://127.0.0.1:" + (server.address() as AddressInfo).port;
  const values: Record<string, string> = {
    OPENADMIN_OIDC_ENABLED: "1", OIDC_ISSUER: issuer, OIDC_CLIENT_ID: "fixture", OIDC_CLIENT_SECRET: secret,
    OIDC_REDIRECT_URI: redirectUri, ADMIN_ORIGIN: "https://admin.example.test", JWT_SECRET: randomBytes(32).toString("hex")
  };
  const login = vi.fn(async () => ({ ok: true }));
  const service = new SsoOidcService({ get: (name: string) => values[name] } as never, { loginWithOidcProfile: login } as never);
  async function authorize() {
    const start = await service.startLogin();
    const response = await fetch(start.authorizeUrl, { redirect: "manual" });
    expect(response.status).toBe(302);
    const callback = new URL(response.headers.get("location")!);
    return { code: callback.searchParams.get("code")!, state: callback.searchParams.get("state")!, transaction: start.transaction };
  }
  try {
    const flow = await authorize();
    await expect(service.handleCallback(flow.code, flow.state, flow.transaction, issuer)).resolves.toEqual({ ok: true });
    expect(login).toHaveBeenCalledWith(expect.objectContaining({ sub: "operator", issuer, email: "admin@example.test" }), {}, "admin");
    await expect(service.handleCallback(flow.code, flow.state, flow.transaction, issuer)).rejects.toThrow();
    badNonce = true;
    const invalid = await authorize();
    await expect(service.handleCallback(invalid.code, invalid.state, invalid.transaction, issuer)).rejects.toThrow();
    expect(login).toHaveBeenCalledTimes(1);
  } finally {
    server.closeAllConnections();
    await new Promise<void>(resolve => server.close(() => resolve()));
  }
}, 30000);
