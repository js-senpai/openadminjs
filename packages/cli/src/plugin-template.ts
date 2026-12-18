export function renderPlugin(id: string, variable: string): string {
  return `import type { OpenAdminPlugin } from "@openadminjs/plugin-sdk";

export const ${variable}Plugin: OpenAdminPlugin = {
  id: ${JSON.stringify(id)},
  version: "0.1.0",
  register({ registerSurface }) {
    registerSurface({
      seo: {
        metadata({ resourceName, record }) {
          if (resourceName !== "posts") return {};
          return { title: record.title ?? "Untitled" };
        }
      }
    });
  }
};

export { ${variable}Plugin as openAdminPlugin };
`;
}
