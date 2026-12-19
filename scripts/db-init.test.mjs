import { afterEach, it } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const script = join(root, "scripts/db-init.mjs");
const dirs = new Set();
afterEach(() => { for (const dir of dirs) rmSync(dir, { recursive: true, force: true }); dirs.clear(); });

function fixture(mode) {
  const dir = mkdtempSync(join(tmpdir(), "openadmin-db-init-")); dirs.add(dir);
  mkdirSync(join(dir, "prisma/migrations/20261219000000_init"), { recursive: true });
  mkdirSync(join(dir, "node_modules/prisma/build"), { recursive: true });
  writeFileSync(join(dir, "prisma/schema.prisma"), 'datasource db {\n  provider = "postgresql"\n  url = env("DATABASE_URL")\n}\n');
  writeFileSync(join(dir, "prisma/migrations/migration_lock.toml"), 'provider = "postgresql"\n');
  const calls = join(dir, "calls.jsonl");
  writeFileSync(join(dir, "node_modules/prisma/build/index.js"), `
    const fs = require("node:fs");
    const args = process.argv.slice(2);
    let input = ""; process.stdin.setEncoding("utf8"); process.stdin.on("data", chunk => input += chunk);
    process.stdin.on("end", () => {
      fs.appendFileSync(process.env.QA_CALLS, JSON.stringify({args,input}) + "\\n");
      if (args.includes("execute") && process.env.QA_MODE === "missing") { console.error("OPENADMINJS_MISSING_PRIVILEGES:schema-create"); process.exitCode = 1; }
      else if (args.includes("execute") && process.env.QA_MODE === "unreachable") { console.error("raw Prisma error for secret DATABASE_URL"); process.exitCode = 1; }
    });
  `);
  const result = spawnSync(process.execPath, [script], {
    cwd: dir,
    encoding: "utf8",
    env: { ...process.env, DATABASE_URL: "postgresql://fixture:secret@localhost/db", QA_MODE: mode, QA_CALLS: calls }
  });
  return { dir, calls, result };
}

it("shows actionable schema grants and stops before running migrations", () => {
  const { calls, result } = fixture("missing");
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /GRANT USAGE, CREATE ON SCHEMA public/);
  assert.doesNotMatch(result.stderr, /secret@localhost/);
  assert.match(readFileSync(calls, "utf8"), /"execute"/);
  assert.doesNotMatch(readFileSync(calls, "utf8"), /"migrate"/);
});

it("keeps database connection failures concise and secret-free", () => {
  const { result } = fixture("unreachable");
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Could not verify PostgreSQL privileges/);
  assert.doesNotMatch(result.stderr, /raw Prisma error/);
  assert.doesNotMatch(result.stderr, /secret@localhost/);
});

it("probes before using reviewed migration deploy and generate", () => {
  const { calls, result } = fixture("healthy");
  assert.equal(result.status, 0);
  const args = readFileSync(calls, "utf8").trim().split("\n").map(line => JSON.parse(line).args);
  assert.deepEqual(args.map(item => item.slice(0, 2)), [["db", "execute"], ["migrate", "deploy"], ["generate", "--schema"]]);
});
