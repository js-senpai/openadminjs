import { describe, expect, it } from "vitest";
import { pluginAiExample } from "./index";
import * as pluginModule from "./plugins/welcome-ai.plugin";

describe("pluginAiExample", () => {
  it("exports a plugin with stable id", () => {
    expect(pluginAiExample.plugin.id).toBe("com.example.welcome-ai");
  });

  it("includes minimal manifest capabilities", () => {
    expect(pluginAiExample.manifestEntry.trustMode).toBe("trusted");
    expect(Reflect.get(pluginModule, "openAdminPlugin")).toBe(pluginAiExample.plugin);
    expect(pluginAiExample.manifestEntry.capabilities).toEqual(["seo.extend", "admin.ui.extend"]);
  });

  it("contains AI enablement env keys", () => {
    expect(pluginAiExample.env.OPENADMIN_AI_ENABLED).toBe("1");
    expect(pluginAiExample.env.OPENADMIN_AI_PROVIDER).toBe("openai");
    expect(pluginAiExample.env).toHaveProperty("OPENAI_API_KEY");
    expect(pluginAiExample.env).not.toHaveProperty("OPENADMIN_AI_API_KEY");
    expect(pluginAiExample.env).not.toHaveProperty("OPENADMIN_AI_MAX_TOKENS");
  });
});
