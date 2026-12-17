import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { composeSchema } from "../packages/prisma/src/index.mjs";

const installer = fileURLToPath(new URL("./install-crm.mjs", import.meta.url));

for (const [provider, limit] of [["sqlite", 15], ["postgresql", 17], ["mysql", 17]]) {
  test(`fresh ${provider} CRM deal inputs are capped at ${limit} characters`, () => {
    const root = mkdtempSync(join(tmpdir(), "openadmin-crm-"));
    try {
      const registryDir = join(root, "apps/api/src/resources");
      mkdirSync(registryDir, { recursive: true });
      mkdirSync(join(root, "prisma"));
      const schema = composeSchema({ provider });
      writeFileSync(join(root, "prisma/schema.prisma"), schema);
      writeFileSync(join(registryDir, "registry.ts"), "export const resources = [];\n");
      const plan = spawnSync(process.execPath, [installer, "--dry-run"], { cwd: root, encoding: "utf8" });
      assert.equal(plan.status, 0, plan.stderr);
      assert.equal(readFileSync(join(root, "prisma/schema.prisma"), "utf8"), schema);
      const install = spawnSync(process.execPath, [installer, "--apply"], { cwd: root, encoding: "utf8" });
      assert.equal(install.status, 0, install.stderr);
      assert.match(readFileSync(join(registryDir, "crm/deals.resource.ts"), "utf8"),
        new RegExp(`decimalScale: 2, maxLength: ${limit},`));
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
}
