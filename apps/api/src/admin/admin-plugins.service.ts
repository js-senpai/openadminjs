import { existsSync, readFileSync } from "node:fs";
import { Injectable, Logger } from "@nestjs/common";
import { bundledOpenAdminPlugins } from "../plugins/bundled/registry";
import { resolveWritableManifestPath } from "../plugins/manifest-path";
import { pluginManifestSchema, type PluginManifest } from "../plugins/manifest.schema";
import { pluginRuntime } from "../plugins/plugin-runtime";
import { hasExactPermission } from "../common/permission-policy";

const log = new Logger("AdminPlugins");
@Injectable()
export class AdminPluginsService {
  readManifestOrEmpty(): PluginManifest {
    const path = resolveWritableManifestPath();
    if (!existsSync(path)) return { version: 1, plugins: [] };
    try {
      const result = pluginManifestSchema.safeParse(JSON.parse(readFileSync(path, "utf8")));
      if (result.success) return result.data;
    } catch { /* report a safe diagnostic */ }
    log.warn("Invalid plugin manifest");
    return { version: 1, plugins: [] };
  }

  getState() {
    const manifest = this.readManifestOrEmpty();
    return {
      bundledAvailable: Object.keys(bundledOpenAdminPlugins),
      plugins: manifest.plugins.map(({ id, enabled, bundled, package: pkg, trustMode, capabilities }) => ({ id, enabled, bundled, package: pkg, trustMode, capabilities })),
      runtime: {
        adminUiExtensions: pluginRuntime.getAdminUiExtensions().length,
        jobs: pluginRuntime.getJobs().length,
        apiHooks: pluginRuntime.getApiHooks().length,
        mediaHooks: pluginRuntime.getMediaHooks().length,
        seoHooks: pluginRuntime.getSeoHooks().length
      },
      management: "deployment-only"
    };
  }

  getDashboardWidgets(permissions: string[]) {
    return this.getExtensions(permissions).filter(item => item.kind === "widget")
      .map(item => ({ id: item.id, title: item.title, config: { description: item.description } }));
  }
  getExtensions(permissions: string[]) {
    return pluginRuntime.getPluginUiEntries().filter(entry =>
      hasExactPermission(permissions, entry.permission ?? "plugins.execute")
    ).map(({ plugin, id, title, kind, route, config }) => {
      const validRoute = typeof route === "string" && /^\/[a-zA-Z0-9_/-]*$/.test(route) && !route.includes("//");
      return {
        plugin, id, title, kind, route: validRoute ? route : undefined,
        routeError: kind === "action" && !validRoute ? "Plugin action has no valid top-level route." : undefined,
        description: typeof config?.description === "string" ? config.description.slice(0, 4000) : undefined,
        method: typeof config?.method === "string" && ["POST", "PUT", "PATCH", "DELETE", "GET"].includes(config.method) ? config.method : "POST"
      };
    });
  }
}
