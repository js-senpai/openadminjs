import { afterEach, describe, expect, it, vi } from "vitest";
import { getPublicRecord, listPublicRecords } from "./openadmin-client";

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
