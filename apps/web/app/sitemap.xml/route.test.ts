import { afterEach, expect, it, vi } from "vitest";

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

it("serves a public XML sitemap with API post paths and last-modified values", async () => {
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://store.example.test");
  vi.stubEnv("API_INTERNAL_URL", "http://api:4000");
  const { GET } = await import("./route");
  const fetch = vi.fn().mockResolvedValue(Response.json([
    { id: "post-1", slug: "coffee", updatedAt: "2026-12-19T00:00:00.000Z", seoPath: "/articles/coffee", seoLastModified: "2026-12-18T00:00:00.000Z" }
  ]));
  vi.stubGlobal("fetch", fetch);

  const response = await GET();
  const body = await response.text();
  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toBe("application/xml");
  expect(body).toContain("https://store.example.test/");
  expect(body).toContain("https://store.example.test/posts");
  expect(body).toContain("https://store.example.test/articles/coffee");
  expect(body).toContain("<lastmod>2026-12-18T00:00:00.000Z</lastmod>");
  expect(fetch).toHaveBeenCalledWith("http://api:4000/public/posts?view=sitemap&page=1", { cache: "no-store" });
});
