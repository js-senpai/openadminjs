/**
 * Syncs the full-stack source (apps/, packages/, prisma/) into the CLI template so that
 * `openadminjs create` scaffolds a working monorepo out of the box.
 *
 * Run manually:  node scripts/sync-template.mjs
 * Auto-run:      included in `packages/cli` build via "presync-template" npm lifecycle.
 *
 * Exclusions (relative to each source root):
 *   - node_modules/, .next/, dist/, .turbo/
 *   - *.test.ts, *.e2e.test.ts, vitest.config.ts  (internal framework tests)
 *   - packages/cli, packages/create-openadminjs    (the scaffolder itself)
 */
import { cpSync, lstatSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { readReleaseInventory } from "./runtime-inventory.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");
const testTemplate = process.env.NODE_ENV === "test" ? process.env.OPENADMIN_TEST_TEMPLATE_DIR : undefined;
const templateDir = testTemplate ? resolve(testTemplate) : join(root, "packages", "cli", "template");
const { versions, cli: { nodeEngine } } = readReleaseInventory(root);
const templateManifest = JSON.parse(readFileSync(join(templateDir, "package.json"), "utf8"));
const workspaceManifest = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
if (templateManifest.engines?.node !== nodeEngine || workspaceManifest.engines?.node !== nodeEngine) throw Error("Node engine metadata mismatch in workspace or template");

const SKIP_DIRS = new Set([
  "node_modules",
  ".next",
  "dist",
  ".turbo",
  "storybook-static",
  "coverage",
  "build",
  "out", ".git", ".kilo", ".cursor", ".idea", ".pnpm-store", ".cache", "uploads", "logs", ".storybook"
]);
const SKIP_PKG_NAMES = new Set(["cli", "create-openadminjs"]);

function filter(source) {
  const name = basename(source);
  const stat = lstatSync(source);
  if (stat.isSymbolicLink() || SKIP_DIRS.has(name)) return false;
  if (stat.isDirectory()) return !name.startsWith(".");
  if (/^\.env(?:\.|$)/.test(name) && name !== ".env.example") return false;
  if (/\.(?:test|spec|stories)\.[cm]?[jt]sx?$/.test(name) || /^vitest\.config\./.test(name)) return false;
  if (/\.(?:db|sqlite|sqlite3|log|tsbuildinfo|pem|key|map|tgz|swp)(?:[-.]|$)/i.test(name) || name === ".DS_Store") return false;
  // Explicit source/config/document/media extensions; no compiled JS adjacent to TS source.
  if (source.replaceAll("\\", "/").includes("/src/") && /\.js$/.test(name)) return false;
  return /\.(?:ts|tsx|mts|cts|mjs|cjs|js|jsx|json|yaml|yml|toml|prisma|sql|md|txt|css|svg|png|jpg|jpeg|webp|ico|woff2?|html|sh)$/.test(name) || [".gitignore", ".env.example", "Dockerfile", "LICENSE"].includes(name);
}

function copyDir(src, dest) {
  cpSync(src, dest, { recursive: true, filter });
}

// ── apps ──────────────────────────────────────────────────────────────────────
rmSync(join(templateDir, "apps"), { recursive: true, force: true });
mkdirSync(join(templateDir, "apps"), { recursive: true });
for (const app of readdirSync(join(root, "apps"))) {
  copyDir(join(root, "apps", app), join(templateDir, "apps", app));
}

// ── packages (exclude cli scaffolders) ────────────────────────────────────────
rmSync(join(templateDir, "packages"), { recursive: true, force: true });
mkdirSync(join(templateDir, "packages"), { recursive: true });
for (const pkg of readdirSync(join(root, "packages"))) {
  if (SKIP_PKG_NAMES.has(pkg)) continue;
  copyDir(join(root, "packages", pkg), join(templateDir, "packages", pkg));
}

// ── prisma ────────────────────────────────────────────────────────────────────
rmSync(join(templateDir, "prisma"), { recursive: true, force: true });
copyDir(join(root, "prisma"), join(templateDir, "prisma"));

// ── root TypeScript base config (required by apps/*/tsconfig.json extends) ───
cpSync(join(root, "tsconfig.base.json"), join(templateDir, "tsconfig.base.json"));

// Include reviewed deployment and example installation assets in generated apps.
for (const path of [".dockerignore","compose.yaml",".env.production.example"]) cpSync(join(root,path),join(templateDir,path));
// The reference recipe keeps the same strict install as the repository, but a
// generated project may not have been installed yet and needs its own lockfile.
const dockerfile = readFileSync(join(root, "Dockerfile"), "utf8");
const frozenInstall = "RUN pnpm install --frozen-lockfile";
if (dockerfile.split(frozenInstall).length !== 2) throw Error("Expected one frozen install in reference Dockerfile");
writeFileSync(join(templateDir, "Dockerfile"), dockerfile.replace(frozenInstall, [
  "RUN test -s pnpm-lock.yaml || { echo 'Missing project pnpm-lock.yaml. On the host run pnpm install --lockfile-only --no-frozen-lockfile --ignore-scripts, then review and commit the lockfile.' >&2; exit 1; }",
  frozenInstall
].join("\n")));
mkdirSync(join(templateDir,"scripts"),{recursive:true});
for(const name of ["install-crm.mjs","schema.mjs","migrate-existing.mjs","db-init.mjs","postgres-db-preflight.mjs","run-workspaces.mjs","dev-memory.mjs"]) cpSync(join(root,"scripts",name),join(templateDir,"scripts",name));
copyDir(join(root,"examples","crm-admin"),join(templateDir,"examples","crm-admin"));

// Patch prisma schema: replace hardcoded provider with template placeholder so
// createProject can substitute the user's chosen database driver.
const schemaPath = join(templateDir, "prisma", "schema.prisma");
const schema = readFileSync(schemaPath, "utf8");
writeFileSync(schemaPath, schema.replace(/provider\s*=\s*"postgresql"/, 'provider = "__DATABASE_PROVIDER__"'));

console.log("✓ Template synced from apps/, packages/, prisma/");


writeFileSync(join(templateDir,"runtime-versions.json"),JSON.stringify(versions,null,2)+"\n");
