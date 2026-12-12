import { createRequire } from "node:module";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
type External = (request: { context: string; request: string }, callback: (error?: Error | null, result?: string) => void) => void;
const configure = require("../webpack.config.cjs") as (options: object) => { externals: External[] };
const api = resolve(import.meta.dirname, "..");
const rootModules = resolve(api, "../../node_modules");

function externalize(name: string) {
  return new Promise<string | undefined>((resolveResult, reject) => {
    configure({}).externals[0]!({ context: api, request: name }, (error, result) => {
      if (error) reject(error);
      else resolveResult(result);
    });
  });
}

describe("API webpack dependency layout", () => {
  it("externalizes root-only hoisted dependencies", async () => {
    // Vite is a root direct dependency but not an API direct dependency.
    expect(existsSync(resolve(rootModules, "vite"))).toBe(true);
    expect(existsSync(resolve(api, "node_modules/vite"))).toBe(false);
    expect(await externalize("vite")).toBe("commonjs vite");
  });

  it("preserves existing app-local dependencies and internal/ESM allowlist", async () => {
    expect(await externalize("@nestjs/graphql")).toBe("commonjs @nestjs/graphql");
    for (const name of ["@openadminjs/core", "openid-client", "oauth4webapi", "jose"]) {
      expect(await externalize(name)).toBeUndefined();
    }
  });
});
