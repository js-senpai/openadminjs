import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { request as httpRequest } from "node:http";
import { createServer, get } from "node:https";
import { tmpdir } from "node:os";
import { join } from "node:path";

const publicUrl = new URL("https://127.0.0.1:4339");
const upstream = new URL("http://127.0.0.1:3000");
const temporary = mkdtempSync(join(tmpdir(), "openadmin-compose-tls-"));
const keyPath = join(temporary, "key.pem");
const certPath = join(temporary, "cert.pem");
let server;

try {
  execFileSync("openssl", ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "1",
    "-subj", "/CN=127.0.0.1", "-addext", "subjectAltName=IP:127.0.0.1",
    "-keyout", keyPath, "-out", certPath], { timeout: 10_000, stdio: "ignore" });
  const ca = readFileSync(certPath);
  server = createServer({ key: readFileSync(keyPath), cert: ca }, (req, res) => {
    if (req.method !== "GET" || !["/dashboard", "/login?next=%2Fdashboard"].includes(req.url)) {
      res.writeHead(404).end();
      return;
    }
    const upstreamRequest = httpRequest(new URL(req.url, upstream), { timeout: 10_000 }, response => {
      res.writeHead(response.statusCode ?? 502, response.headers);
      response.pipe(res);
    });
    upstreamRequest.on("timeout", () => upstreamRequest.destroy());
    upstreamRequest.on("error", () => res.writeHead(502).end());
    upstreamRequest.end();
  });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(Number(publicUrl.port), publicUrl.hostname, resolve);
  });
  const throughTls = path => new Promise((resolve, reject) => {
    const req = get(new URL(path, publicUrl), { ca, timeout: 10_000 }, response => {
      response.resume();
      response.once("end", () => resolve({ status: response.statusCode, location: response.headers.location }));
      response.once("error", reject);
    });
    req.once("timeout", () => req.destroy(new Error("TLS request timed out")));
    req.once("error", reject);
  });
  const protectedPage = await throughTls("/dashboard");
  assert.equal(protectedPage.status, 307);
  const expected = new URL("/login?next=%2Fdashboard", publicUrl);
  assert.equal(protectedPage.location, expected.href);
  assert.equal((await throughTls(expected.pathname + expected.search)).status, 200);
  console.log("The protected route redirected to the client-facing HTTPS login; the trusted TLS login returned 200.");
} finally {
  if (server?.listening) {
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
  rmSync(temporary, { recursive: true, force: true });
}
