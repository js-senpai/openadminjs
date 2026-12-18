import { afterEach, expect, it, vi } from "vitest";
import { isSameOrigin } from "./server-api";
import type { NextRequest } from "next/server";

afterEach(() => vi.unstubAllEnvs());
it("accepts only explicitly configured origins", () => {
  vi.stubEnv("ADMIN_ORIGIN", "http://localhost:3000");
  const request = (origin: string) => ({ headers: new Headers({ origin }), nextUrl: { origin } }) as unknown as NextRequest;
  expect(isSameOrigin(request("http://localhost:3000"))).toBe(true);
  expect(isSameOrigin(request("http://127.0.0.1:3000"))).toBe(false);
  expect(isSameOrigin(request("https://evil.example"))).toBe(false);
});
