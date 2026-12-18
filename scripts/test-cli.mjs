import { spawnSync } from "node:child_process";
import { copyFileSync, mkdtempSync, mkdirSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const cli = join(root, "packages", "cli");
const require = createRequire(join(cli, "package.json"));
const temporary = mkdtempSync(join(tmpdir(), "openadmin-cli-test-"));
const template = join(temporary, "template");
const env = { ...process.env, NODE_ENV: "test", OPENADMIN_TEST_TEMPLATE_DIR: template };
try {
  mkdirSync(template);
  for (const file of [".env.example", ".gitignore", "README.md", "package.json", "pnpm-workspace.yaml", "tsconfig.base.json"]) {
    copyFileSync(join(cli, "template", file), join(template, file));
  }
  for (const [script, cwd] of [
    [join(root, "scripts", "sync-template.mjs"), root],
    [join(dirname(require.resolve("vitest/package.json")), "vitest.mjs"), cli]
  ]) {
    const result = spawnSync(process.execPath, [script, ...(cwd === cli ? ["run"] : [])], { cwd, env, stdio: "inherit" });
    if (result.error) throw result.error;
    if (result.status !== 0) { process.exitCode = result.status ?? 1; break; }
  }
} finally { rmSync(temporary, { recursive: true, force: true }); }
