import { afterEach, expect, it, vi } from "vitest";
import { publicFileUrl } from "./public-file-url";

afterEach(() => vi.unstubAllEnvs());

it("builds an absolute URL from the configured public API origin", () => {
  vi.stubEnv("PUBLIC_API_ORIGIN", "https://api.example.test/");
  vi.stubEnv("NODE_ENV", "production");
  expect(publicFileUrl("file/1")).toBe("https://api.example.test/store/files/file%2F1");
});

it("allows loopback HTTP only outside production and rejects missing or unsafe origins", () => {
  vi.stubEnv("PUBLIC_API_ORIGIN", "http://localhost:4000");
  vi.stubEnv("NODE_ENV", "development");
  expect(publicFileUrl("f1")).toBe("http://localhost:4000/store/files/f1");
  vi.stubEnv("NODE_ENV", "production");
  expect(() => publicFileUrl("f1")).toThrow(/HTTPS origin/);
  vi.stubEnv("PUBLIC_API_ORIGIN", "https://user:secret@example.test");
  expect(() => publicFileUrl("f1")).toThrow(/HTTPS origin/);
  vi.stubEnv("PUBLIC_API_ORIGIN", "");
  expect(() => publicFileUrl("f1")).toThrow(/before publishing/);
});
