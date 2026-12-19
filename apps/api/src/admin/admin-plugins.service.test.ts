import { expect, it } from "vitest";
import { pluginRuntime } from "../plugins/plugin-runtime";
import { AdminPluginsService } from "./admin-plugins.service";

it("filters plugin extensions and widgets by current permissions", () => {
  pluginRuntime.register("test.ui", { adminUi: [
    { kind: "menu", id: "test-menu", title: "Menu", route: "/plugins/extensions/test-page" },
    { kind: "page", id: "test-page", title: "Page", permission: "items.read" },
    { kind: "action", id: "test-action", title: "Action", permission: "items.update", route: "//evil.example" },
    { kind: "widget", id: "test-widget", title: "Widget", config: { description: "Status" } }
  ] });
  try {
    const service = new AdminPluginsService();
    expect(service.getExtensions([])).toEqual([]);
    expect(service.getExtensions(["items.read"]).map(e => e.id)).toEqual(["test-page"]);
    expect(service.getExtensions(["items.update"])[0]?.route).toBeUndefined();
    expect(service.getExtensions(["items.update"])[0]?.routeError).toBe("Plugin action has no valid top-level route.");
    expect(service.getDashboardWidgets(["plugins.execute"])).toEqual([
      { id: "test-widget", title: "Widget", config: { description: "Status" } }
    ]);
  } finally { pluginRuntime.removeBySource("test.ui"); }
});
