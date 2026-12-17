import { NextRequest } from "next/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { POST as forgot } from "./forgot/route";
import { POST as reset } from "./reset/route";

const origin = "https://admin.example.test";
const body = { token: "fixture-email-token", password: "fixture-new-password" };
const upstream = vi.fn<typeof fetch>();
const request = (operation: "forgot" | "reset", data: unknown, requestOrigin = origin) =>
  new NextRequest(origin + "/api/auth/password/" + operation, {
    method: "POST",
    headers: { origin: requestOrigin, "content-type": "application/json" },
    body: JSON.stringify(data)
  });
const json = (data: unknown, status = 200, headers?: HeadersInit) =>
  new Response(JSON.stringify(data), { status, headers });

beforeEach(() => { vi.stubEnv("ADMIN_ORIGIN", origin); vi.stubGlobal("fetch", upstream); });
afterEach(() => { upstream.mockReset(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

it("forwards the same-origin email token and new password to the existing API without starting a session", async () => {
  upstream.mockResolvedValueOnce(json({ ok: true }, 201));
  const response = await reset(request("reset", body));
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ ok: true });
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(response.headers.get("referrer-policy")).toBe("no-referrer");
  expect(response.headers.get("set-cookie")).toBeNull();
  const [path, init] = upstream.mock.calls[0]!;
  expect(String(path)).toMatch(/\/auth\/password\/reset$/);
  expect(init?.redirect).toBe("error");
  expect(JSON.parse(String(init?.body))).toEqual(body);
});
it("returns only a neutral success response for reset requests", async () => {
  upstream.mockResolvedValueOnce(json({ ok: true, message: "If the email exists…" }, 201));
  expect(await (await forgot(request("forgot", { email: "fixture@example.test" }))).json()).toEqual({ ok: true });
});
it("preserves throttling and does not copy provider internals into the page", async () => {
  upstream.mockResolvedValueOnce(json({ detail: "upstream internal fixture" }, 429, { "retry-after": "30" }));
  const response = await reset(request("reset", body));
  expect(response.status).toBe(429);
  expect(response.headers.get("retry-after")).toBe("30");
  expect(await response.json()).toEqual({ message: "Too many requests" });
});
it("retains the authentication proxy origin and body requirements for recovery", async () => {
  expect((await reset(request("reset", body, "https://another.example.test"))).status).toBe(403);
  expect((await reset(request("reset", { password: body.password }))).status).toBe(400);
  expect(upstream).not.toHaveBeenCalled();
});
