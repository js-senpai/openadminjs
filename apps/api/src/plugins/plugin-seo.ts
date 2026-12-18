import { pluginRuntime } from "./plugin-runtime";

export function publicPluginPath(value: unknown): string | undefined {
  if (typeof value !== "string" || value.length > 2048 || !value.startsWith("/") || value.startsWith("//") ||
      /[\\\x00-\x20?#]/.test(value) || value.split("/").some(part => part === "." || part === "..")) return undefined;
  return value;
}
export async function publicPluginMetadata(resourceName: string, record: Record<string, unknown>) {
  const result: { title?: string; description?: string; canonical?: string } = {};
  for (const hook of pluginRuntime.getSeoHooks()) {
    try {
      const data = await hook.metadata?.({ resourceName, record: { ...record } });
      if (!data) continue;
      if (typeof data.title === "string") result.title = data.title.slice(0, 300);
      if (typeof data.description === "string") result.description = data.description.slice(0, 1000);
      const canonical = publicPluginPath(data.canonical);
      if (canonical) result.canonical = canonical;
    } catch { /* Keep the default public metadata when a plugin fails. */ }
  }
  return result;
}
export async function publicPluginSitemap(resourceName: string, record: Record<string, unknown>) {
  let result: { seoPath: string; seoLastModified?: string } | undefined;
  for (const hook of pluginRuntime.getSeoHooks()) {
    try {
      const entry = await hook.sitemapEntry?.({ resourceName, record: { ...record } });
      const path = publicPluginPath(entry?.url);
      if (path) result = { seoPath: path, ...(entry?.lastModified && Number.isFinite(Date.parse(entry.lastModified)) ? { seoLastModified: new Date(entry.lastModified).toISOString() } : {}) };
    } catch { /* Keep the default sitemap entry. */ }
  }
  return result;
}
