import { afterEach, describe, expect, it, vi } from "vitest";
import { getPublicRecord, listPublicRecords, listPublicSitemapRecords } from "./openadmin-client";

const post = { id: "record-key", slug: "fresh-post", title: "Fresh post", excerpt: "Public excerpt" };

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

describe("public posts", () => {
  it("queries the persisted public list at runtime rather than rendering the demo", async () => {
    vi.stubEnv("API_INTERNAL_URL", "http://api:4000/");
    const fetch = vi.fn().mockResolvedValueOnce(Response.json([post])).mockResolvedValueOnce(Response.json([]));
    vi.stubGlobal("fetch", fetch);
    await expect(listPublicRecords("posts")).resolves.toEqual([post]);
    await expect(listPublicRecords("posts")).resolves.toEqual([]);
    expect(fetch).toHaveBeenCalledWith("http://api:4000/public/posts", { cache: "no-store" });
  });

  it("loads a single slug, then returns missing when the CMS archives it", async () => {
    vi.stubEnv("API_INTERNAL_URL", "http://api:4000");
    const fetch = vi.fn().mockResolvedValueOnce(Response.json(post)).mockResolvedValueOnce(new Response(null, { status: 404 }));
    vi.stubGlobal("fetch", fetch);
    await expect(getPublicRecord("posts", "fresh-post")).resolves.toEqual(post);
    await expect(getPublicRecord("posts", "fresh-post")).resolves.toBeUndefined();
    expect(fetch).toHaveBeenCalledWith("http://api:4000/public/posts/fresh-post", { cache: "no-store" });
  });

  it("does not fall back to a cached demo when the API is unavailable", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 503 })));
    await expect(listPublicRecords("posts")).rejects.toThrow("Public posts unavailable");
  });
});

it("requests a bounded page and rejects invalid pages locally", async () => {
  vi.stubEnv("API_INTERNAL_URL", "http://api:4000");
  const fetch = vi.fn().mockResolvedValue(Response.json([post]));
  vi.stubGlobal("fetch", fetch);
  await expect(listPublicRecords("posts", 2)).resolves.toEqual([post]);
  expect(fetch).toHaveBeenCalledWith("http://api:4000/public/posts?page=2", { cache: "no-store" });
  await expect(listPublicRecords("posts", 1001)).rejects.toThrow("Invalid public posts page");
  expect(fetch).toHaveBeenCalledTimes(1);
});

it("loads sitemap summaries across pages without requesting content", async () => {
  vi.stubEnv("API_INTERNAL_URL", "http://api:4000");
  const first = Array.from({ length: 1000 }, (_, index) => ({ id: String(index), slug: "post-" + index }));
  const fetch = vi.fn().mockResolvedValueOnce(Response.json(first)).mockResolvedValueOnce(Response.json([post]));
  vi.stubGlobal("fetch", fetch);
  await expect(listPublicSitemapRecords()).resolves.toEqual([...first, post]);
  expect(fetch).toHaveBeenNthCalledWith(1, "http://api:4000/public/posts?view=sitemap&page=1", { cache: "no-store" });
  expect(fetch).toHaveBeenNthCalledWith(2, "http://api:4000/public/posts?view=sitemap&page=2", { cache: "no-store" });
});
