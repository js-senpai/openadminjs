import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";
import { writeManagedBaseline } from "./upgrade.js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const here = dirname(fileURLToPath(import.meta.url));
const cliRoot = join(here, "..");
const distEntry = join(cliRoot, "dist", "index.js");
const pkgVersion = (JSON.parse(readFileSync(join(cliRoot, "package.json"), "utf8")) as { version: string }).version;

function run(args: string[], cwd = cliRoot) {
  return spawnSync(process.execPath, [distEntry, ...args], { cwd, encoding: "utf8" });
}

beforeAll(() => {
  // Compile the CLI to dist via the TypeScript compiler entry (works in CI and sandbox).
  const tsc = join(cliRoot, "node_modules", "typescript", "bin", "tsc");
  const res = spawnSync(process.execPath, [tsc, "-p", "tsconfig.json"], { cwd: cliRoot, encoding: "utf8" });
  if (res.status !== 0) throw new Error(`tsc build failed: ${res.stderr || res.stdout}`);
  if (!existsSync(distEntry)) throw new Error("dist/index.js not produced");
}, 60000);

describe("openadminjs CLI e2e", () => {
  it("--version prints the package version and exits 0", () => {
    const r = run(["--version"]);
    expect(r.status).toBe(0);
    expect(r.stdout).toContain(`openadminjs ${pkgVersion}`);
  });

  it("-v behaves like --version", () => {
    const r = run(["-v"]);
    expect(r.status).toBe(0);
    expect(r.stdout).toContain(`openadminjs ${pkgVersion}`);
  });

  it("reports an unapplied batch as failure when the upgrade requires a manual change", () => {
    const dir = mkdtempSync(join(tmpdir(), "oaj-e2e-upgrade-manual-"));
    const path = "apps/admin/components/resource-table.tsx";
    try {
      mkdirSync(dirname(join(dir, path)), { recursive: true });
      writeFileSync(join(dir, path), "// old managed content");
      writeManagedBaseline(dir);
      const result = run(["upgrade", "--apply", "--json"], dir);
      expect(result.status).toBe(1);
      expect(result.stderr).toContain("No managed files were changed");
      expect(JSON.parse(result.stdout)).toContainEqual({ path, status: "update", applied: false });
      expect(readFileSync(join(dir, path), "utf8")).toBe("// old managed content");
      expect(existsSync(join(dir, ".openadminjs-patch-backup"))).toBe(false);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });

  it("--help exits 0 and lists commands", () => {
    const r = run(["--help"]);
    expect(r.status).toBe(0);
    expect(r.stdout).toMatch(/create/);
    expect(r.stdout).toMatch(/generate/);
    expect(r.stdout).toMatch(/doctor/);
  });

  it("--help output is printed exactly once (no duplicate banner)", () => {
    const r = run(["--help"]);
    expect(r.status).toBe(0);
    const usageCount = (r.stdout.match(/Usage:/g) ?? []).length;
    expect(usageCount).toBe(1);
  });

  it("create --help prints once and documents non-interactive flags", () => {
    const r = run(["create", "--help"]);
    expect(r.status).toBe(0);
    expect((r.stdout.match(/Usage:/g) ?? []).length).toBe(1);
    expect(r.stdout).toMatch(/--package-manager/);
    expect(r.stdout).toMatch(/--admin-password-env/);
    expect(r.stdout).toMatch(/--skip-redis/);
  });

  it("create --non-interactive without a name fails with an actionable error", () => {
    const r = run(["create", "--non-interactive"]);
    expect(r.status).not.toBe(0);
    expect(r.stderr).toMatch(/project name is required/i);
  });

  it("non-interactive create scaffolds a project without prompting or leaking secrets", () => {
    const proj = mkdtempSync(join(tmpdir(), "oaj-e2e-create-"));
    try {
      const r = run(
        [
          "create",
          "demo",
          "--database",
          "sqlite",
          "--package-manager",
          "pnpm",
          "--admin-email",
          "admin@example.com",
          "--skip-redis",
          "--no-install",
          "--no-git",
          "--yes"
        ],
        proj
      );
      expect(r.status).toBe(0);
      const appDir = join(proj, "demo");
      expect(existsSync(join(appDir, "package.json"))).toBe(true);
      const env = readFileSync(join(appDir, "apps", "api", ".env"), "utf8");
      expect(env).toMatch(/^REDIS_URL=$/m);
      expect(env).toMatch(/SUPERADMIN_PASSWORD=.+/);
      // The generated password must never be echoed to stdout/stderr.
      const pw = env.split(/\r?\n/).find((l) => l.startsWith("SUPERADMIN_PASSWORD="))!.slice("SUPERADMIN_PASSWORD=".length);
      expect(pw.length).toBeGreaterThan(8);
      expect(r.stdout).not.toContain(pw);
      expect(r.stderr).not.toContain(pw);
    } finally {
      rmSync(proj, { recursive: true, force: true });
    }
  });

  it("unknown command errors and exits non-zero", () => {
    const r = run(["definitely-not-a-command"]);
    expect(r.status).not.toBe(0);
    expect(r.stderr).toMatch(/Unknown command/);
    expect(r.stderr).toMatch(/--help/);
  });

  it("db migrate --dry-run prints the command without running it", () => {
    const r = run(["db", "migrate", "dev", "--dry-run"]);
    expect(r.status).toBe(0);
    expect(r.stdout).toMatch(/db:migrate/);
  });

  it("generate field is routed to its own handler (not the generic generate)", () => {
    const proj = mkdtempSync(join(tmpdir(), "oaj-e2e-"));
    try {
      const resDir = join(proj, "apps", "api", "src", "resources");
      mkdirSync(resDir, { recursive: true });
      writeFileSync(
        join(resDir, "post.resource.ts"),
        `import { defineResource } from '@openadminjs/core';\n\nexport default defineResource({\n  name: 'posts',\n  model: 'Post',\n  fields: {\n    id: { type: 'id', label: 'ID' },\n  },\n  permissions: {},\n});\n`
      );
      const r = run(["generate", "field", "post", "title", "--type", "text", "--required"], proj);
      expect(r.status).toBe(0);
      const updated = readFileSync(join(resDir, "post.resource.ts"), "utf8");
      expect(updated).toMatch(/fields:\s*\{[\s\S]*?title:\s*\{/);
      expect(updated).toContain("required: true");
    } finally {
      rmSync(proj, { recursive: true, force: true });
    }
  });

  it("generate resource creates a resource file and rejects unsafe names", () => {
    const proj = mkdtempSync(join(tmpdir(), "oaj-e2e-"));
    try {
      const ok = run(["generate", "resource", "BlogPost"], proj);
      expect(ok.status).toBe(0);
      const generated = join(proj, "apps", "api", "src", "resources", "blog-post.resource.ts");
      expect(existsSync(generated)).toBe(true);
      expect(readFileSync(generated, "utf8")).toContain("model: 'blogPost'");
      const decimal = run(["generate", "field", "blog-post", "price", "--type", "decimal"], proj);
      expect(decimal.status).toBe(0);
      expect(decimal.stdout).toContain("price Decimal?");
      const integer = run(["generate", "field", "blog-post", "priceCents", "--type", "integer"], proj);
      expect(integer.status).toBe(0);
      expect(integer.stdout).toContain("priceCents Int?");
      const float = run(["generate", "field", "blog-post", "score", "--type", "float"], proj);
      expect(float.status).toBe(0);
      expect(float.stdout).toContain("score Float?");
      const resource = readFileSync(generated, "utf8");
      expect(resource).toMatch(/priceCents:\s*\{[^}]*integer: true, min: -2147483648, max: 2147483647/);
      expect(resource).not.toMatch(/score:\s*\{[^}]*integer: true/);

      const bad = run(["generate", "resource", "../evil"], proj);
      expect(bad.status).not.toBe(0);
      expect(existsSync(join(proj, "..", "evil.resource.ts"))).toBe(false);
    } finally {
      rmSync(proj, { recursive: true, force: true });
    }
  });

  it("generate with unknown kind errors", () => {
    const r = run(["generate", "bogus", "x"]);
    expect(r.status).not.toBe(0);
    expect(r.stderr).toMatch(/Unknown generate kind/);
  });
});

describe("CLI create option validation", () => {
  it.each([
    [["--api-port", "65536"], /api port.*1.*65535/i],
    [["--api-port", "0"], /api port.*1.*65535/i],
    [["--api-port", "abc"], /api port.*1.*65535/i],
    [["--api-port", "4000.5"], /api port.*1.*65535/i],
    [["--admin-email", "not-an-email"], /valid.*email/i],
    [["--admin-email", "admin@@example.test"], /valid.*email/i],
    [["--db", "sqlite", "--db", "bad"], /--db.*once/i],
    [["--database", "sqlite", "--db", "mysql"], /--db.*once/i],
    [["--pm", "pnpm", "--package-manager", "npm"], /--pm.*once/i],
    [["--db"], /--db.*value.*missing/i]
  ] as const)("rejects %j before creating files", (flags, diagnostic) => {
    const cwd = mkdtempSync(join(tmpdir(), "oaj-create-invalid-"));
    try {
      const r = run(["create", "invalid", "--no-install", "--no-git", "--skip-redis", "--non-interactive", ...flags], cwd);
      expect(r.status).toBe(1);
      expect(r.stderr).toMatch(diagnostic);
      expect(existsSync(join(cwd, "invalid"))).toBe(false);
    } finally {
      rmSync(cwd, { recursive: true, force: true });
    }
  });

  it.each(["1", "65535"])("writes valid boundary port %s", (port) => {
    const cwd = mkdtempSync(join(tmpdir(), "oaj-create-valid-"));
    try {
      const r = run(["create", "valid", "--db", "sqlite", "--api-port", port, "--admin-email", "admin@example.test", "--no-install", "--no-git", "--skip-redis", "--non-interactive"], cwd);
      expect(r.status).toBe(0);
      const envFile = readFileSync(join(cwd, "valid", "apps", "api", ".env"), "utf8");
      expect(envFile.split(/\r?\n/)).toContain("API_PORT=" + port);
      expect(envFile.split(/\r?\n/)).toContain("SUPERADMIN_EMAIL=admin@example.test");
    } finally {
      rmSync(cwd, { recursive: true, force: true });
    }
  });
});
