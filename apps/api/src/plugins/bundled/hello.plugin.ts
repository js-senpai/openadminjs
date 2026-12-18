import type { OpenAdminPlugin } from "@openadminjs/plugin-sdk";

export const helloBundledPlugin: OpenAdminPlugin = {
  id: "io.openadminjs.hello",
  version: "1.0.0",
  displayName: "Post title prefix",
  register({ registerResourceHooks, config }) {
    const tag = typeof config.tag === "string" ? config.tag.trim().slice(0, 64) : "";
    registerResourceHooks("posts", {
      beforeCreate({ data }) {
        if (tag && typeof data.title === "string" && !data.title.startsWith(tag + " ")) data.title = tag + " " + data.title;
      }
    });
  }
};
