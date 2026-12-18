import type { OpenAdminPlugin } from "@openadminjs/plugin-sdk";

export const adminWidgetBundledPlugin: OpenAdminPlugin = {
  id: "io.openadminjs.admin-widget",
  version: "0.1.0",
  displayName: "Admin widget demo",
  register({ registerSurface }) {
    registerSurface({
      adminUi: [
        {
          kind: "widget",
          id: "ops-health",
          title: "Ops Health",
          config: { description: "Plugin extensions are available from the workspace navigation." }
        },
        {
          kind: "menu",
          id: "plugin-insights",
          title: "Plugin Insights",
          route: "/plugins/extensions/ops-insights"
        },
        {
          kind: "page",
          id: "ops-insights",
          title: "Plugin Insights",
          config: { description: "Review configured plugins and their registered extensions on the Plugins page." }
        }
      ]
    });
  }
};
