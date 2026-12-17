import { describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { middleware } from "./middleware";

describe("protected page redirects", () => {
  it("keeps the browser origin when the admin listens behind an HTTPS reverse proxy", () => {
    vi.stubEnv("ADMIN_ORIGIN", "https://admin.example.test");
    try {
      const response = middleware(new NextRequest("http://localhost:3000/resources/posts"));
      expect(response.status).toBe(307);
      expect(response.headers.get("location")).toBe("https://admin.example.test/login?next=%2Fresources%2Fposts");
    } finally { vi.unstubAllEnvs(); }
  });

  it("uses the direct request origin if no public admin origin is configured", () => {
    vi.stubEnv("ADMIN_ORIGIN", "");
    try {
      const response = middleware(new NextRequest("http://localhost:3000/dashboard"));
      expect(response.headers.get("location")).toBe("http://localhost:3000/login?next=%2Fdashboard");
    } finally { vi.unstubAllEnvs(); }
  });
});
