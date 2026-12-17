import { createRequire } from "node:module";
import { mkdir, mkdtemp, rename, rm, writeFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { delimiter, join, resolve } from "node:path";
import { it, expect } from "vitest";
import webpack, { type Configuration } from "webpack";

const require = createRequire(import.meta.url);
const configure = require("./webpack.config.cjs") as (options: Configuration) => Configuration;
const api = import.meta.dirname;

it("activates a trusted npm plugin installed next to a relocated production bundle", async () => {
  const scratch = await mkdtemp(join(tmpdir(), "openadmin-webpack-plugin-"));
  try {
    const entry = join(scratch, "entry.mjs");
    const output = join(scratch, "build");
    const runtime = join(scratch, "runtime");
    const packageName = "@openadmin-test/local-plugin";
    const packageDir = join(runtime, "node_modules", packageName);
    await writeFile(entry, `
      import { applyManifestPluginEntry } from ${JSON.stringify(resolve(api, "src/plugins/plugin-loader.ts"))};
      import { pluginRuntime } from ${JSON.stringify(resolve(api, "src/plugins/plugin-runtime.ts"))};
      applyManifestPluginEntry({
        id: "test.local-plugin", package: ${JSON.stringify(packageName)}, trustMode: "trusted",
        enabled: true, config: {}, capabilities: ["admin.ui.extend"]
      }).then(() => {
        console.log(JSON.stringify(pluginRuntime.getAdminUiExtensions()));
      }).catch(e => { console.error(e); process.exitCode = 1; });
    `);
    const options = configure({
      context: api,
      entry,
      mode: "production",
      target: "node",
      externalsPresets: { node: true },
      optimization: { minimize: false },
      node: { __filename: false, __dirname: false },
      output: { path: output, filename: "main.cjs" },
      resolve: {
        extensions: [".ts", ".js"],
        alias: Object.fromEntries(["plugin-sdk", "resource", "core", "permissions"].map(name =>
          ["@openadminjs/" + name, resolve(api, "../../packages", name, "src/index.ts")]))
      },
      module: { rules: [{ test: /\.ts$/, use: {
        loader: require.resolve("ts-loader"),
        options: { configFile: resolve(api, "tsconfig.build.json"), transpileOnly: true }
      } }] }
    });
    await new Promise<void>((ok, bad) => webpack(options, (error, stats) => {
      if (error) bad(error);
      else if (!stats || stats.hasErrors()) bad(new Error(stats?.toString({ all: false, errors: true }) ?? "No webpack stats"));
      else ok();
    }));
    await rename(output, runtime);
    await mkdir(packageDir, { recursive: true });
    await writeFile(join(packageDir, "package.json"), JSON.stringify({ name: packageName, main: "index.cjs" }));
    await writeFile(join(packageDir, "index.cjs"), `
      exports.openAdminPlugin = { id: "test.local-plugin", version: "1.0.0",
        register(ctx) {
          ctx.registerSurface({ adminUi: [{kind:"menu", id:"fixture-menu", title:"Fixture menu", route:"/plugins"}] });
        }
      };
    `);
    const stdout = execFileSync(process.execPath, [join(runtime, "main.cjs")], {
      // The plugin is installed in the relocated app, not the current directory or build tree.
      cwd: scratch,
      encoding: "utf8",
      env: { ...process.env, NODE_ENV: "production", NODE_PATH: [resolve(api, "node_modules"), resolve(api, "../../node_modules")].join(delimiter) }
    });
    expect(stdout).toContain('"id":"fixture-menu"');
  } finally {
    await rm(scratch, { recursive: true, force: true });
  }
}, 45_000);
