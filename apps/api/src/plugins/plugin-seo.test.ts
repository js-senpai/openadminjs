import { expect, it } from "vitest";
import { pluginRuntime } from "./plugin-runtime";
import { publicPluginMetadata, publicPluginPath, publicPluginSitemap } from "./plugin-seo";

it("applies public SEO hooks and rejects external or unsafe paths", async () => {
  pluginRuntime.register("test.seo", { seo: {
    metadata: () => ({ title: "Custom", description: "Summary", canonical: "https://evil.example" }),
    sitemapEntry: () => ({ url: "/posts/custom", lastModified: "2025-01-01" })
  } });
  try {
    expect(await publicPluginMetadata("posts", { title: "Original" })).toEqual({ title: "Custom", description: "Summary" });
    expect(await publicPluginSitemap("posts", { slug: "custom" })).toEqual({ seoPath: "/posts/custom", seoLastModified: "2025-01-01T00:00:00.000Z" });
    for (const path of ["//evil.example", "/../secret", "/\\evil.example", "https://evil.example"]) expect(publicPluginPath(path)).toBeUndefined();
  } finally { pluginRuntime.removeBySource("test.seo"); }
});
