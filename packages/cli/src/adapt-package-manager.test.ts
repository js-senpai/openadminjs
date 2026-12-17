import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { describe, expect, it } from "vitest";
import { adaptProjectForPackageManager } from "./adapt-package-manager.js";
import { createProject } from "./create-project.js";

const BASE_OPTIONS = {
  database: "postgresql",
  superadminEmail: "admin@localhost.dev",
  superadminPassword: "password1234",
  databaseUrl: "postgresql://localhost:5432/my-app?schema=public",
  redisUrl: "redis://localhost:6379",
  jwtSecret: "test-jwt-secret",
  jwtRefreshSecret: "test-jwt-refresh-secret",
  adminOrigin: "http://localhost:3000",
  apiPort: "4000",
  git: false,
  install: false
} as const;

describe("adaptProjectForPackageManager", () => {

  it.each(["npm", "yarn"] as const)("pins prerelease local packages for %s and rejects missing links", pm => {
    const dir = mkdtempSync(join(tmpdir(), "openadminjs-workspace-version-"));
    try {
      const root = join(dir, "package.json");
      const api = join(dir, "apps", "api", "package.json");
      const core = join(dir, "packages", "core", "package.json");
      mkdirSync(join(dir, "apps", "api"), { recursive: true });
      mkdirSync(join(dir, "packages", "core"), { recursive: true });
      writeFileSync(root, JSON.stringify({ name: "fixture", scripts: {} }));
      writeFileSync(core, JSON.stringify({ name: "@openadminjs/core", version: "0.2.0-rc.1" }));
      const invalid = JSON.stringify({ name: "api", version: "0.1.0", dependencies: { "@openadminjs/missing": "workspace:*" } });
      writeFileSync(api, invalid);
      expect(() => adaptProjectForPackageManager(dir, pm)).toThrow(/Missing local workspace dependency/);
      expect(readFileSync(api, "utf8")).toBe(invalid);
      expect(JSON.parse(readFileSync(root, "utf8")).workspaces).toBeUndefined();
      writeFileSync(api, JSON.stringify({ name: "api", version: "0.1.0", dependencies: { "@openadminjs/core": "workspace:^" } }));
      adaptProjectForPackageManager(dir, pm);
      expect(JSON.parse(readFileSync(api, "utf8")).dependencies["@openadminjs/core"]).toBe("0.2.0-rc.1");
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });


  it("translates nested override parents without losing root pin", () => {
    const dir = mkdtempSync(join(tmpdir(), "openadminjs-override-"));
    try {
      writeFileSync(join(dir, "package.json"), JSON.stringify({ name: "fixture", scripts: {}, pnpm: { overrides: {
        "@nestjs/graphql": "13.4.0",
        "@nestjs/graphql>@graphql-tools/utils": "12.0.2",
        "next>sharp": "0.35.5",
        "glob@14.0.6>minimatch": "11.0.10",
        "ws@>=7.0.0 <7.5.14": "7.5.14"
      } } }));
      adaptProjectForPackageManager(dir, "npm");
      const root = JSON.parse(readFileSync(join(dir, "package.json"), "utf8"));
      expect(root.overrides).toEqual({
        "@nestjs/graphql": { ".": "13.4.0", "@graphql-tools/utils": "12.0.2" },
        next: { sharp: "0.35.5" },
        "glob@14.0.6": { minimatch: "11.0.10" },
        "ws@>=7.0.0 <7.5.14": "7.5.14"
      });
      expect(root.pnpm).toBeUndefined();
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });

  it("uses the explicit Yarn resolution policy without broadening ranges", () => {
    const dir = mkdtempSync(join(tmpdir(), "openadminjs-yarn-policy-"));
    try {
      writeFileSync(join(dir, "package.json"), JSON.stringify({ name: "fixture", scripts: {},
        pnpm: { overrides: { "ws@>=7.0.0 <7.5.14": "7.5.14" } },
        openadminDependencyPolicy: { yarnResolutions: { "**/subscriptions-transport-ws/ws": "7.5.14" } }
      }));
      adaptProjectForPackageManager(dir, "yarn");
      const root = JSON.parse(readFileSync(join(dir, "package.json"), "utf8"));
      expect(root.resolutions).toEqual({ "**/subscriptions-transport-ws/ws": "7.5.14" });
      expect(root.pnpm).toBeUndefined();
      expect(root.openadminDependencyPolicy).toBeUndefined();
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });

  it("rejects an unrepresentable Yarn selector without an explicit policy", () => {
    const dir = mkdtempSync(join(tmpdir(), "openadminjs-yarn-policy-"));
    try {
      const path = join(dir, "package.json");
      const original = JSON.stringify({ name: "fixture", scripts: {}, pnpm: { overrides: { "ws@>=7.0.0 <7.5.14": "7.5.14" } } });
      writeFileSync(path, original);
      expect(() => adaptProjectForPackageManager(dir, "yarn")).toThrow(/explicit resolutions/);
      expect(readFileSync(path, "utf8")).toBe(original);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });

  it.each([
    ["pnpm", "pnpm --filter @openadminjs/api prisma:generate"],
    ["npm", "npm run prisma:generate --workspace=@openadminjs/api"],
    ["yarn", "yarn workspace @openadminjs/api prisma:generate"],
  ] as const)("routes %s generate to the generated API Prisma script", (packageManager, expected) => {
    const cwd = mkdtempSync(join(tmpdir(), "oaj-generate-script-"));
    try {
      const { targetDir } = createProject({ ...BASE_OPTIONS, packageManager, projectName: "generate-test", cwd });
      const root = JSON.parse(readFileSync(join(targetDir, "package.json"), "utf8"));
      const api = JSON.parse(readFileSync(join(targetDir, "apps/api/package.json"), "utf8"));
      expect(api.scripts["prisma:generate"]).toContain("prisma generate");
      expect(root.scripts.generate).toBe(expected);
    } finally { rmSync(cwd, { recursive: true, force: true }); }
  });

  it("keeps pnpm layout unchanged", () => {
    const cwd = mkdtempSync(join(tmpdir(), "openadminjs-adapt-"));
    try {
      const result = createProject({ ...BASE_OPTIONS, packageManager: "pnpm", projectName: "pnpm-app", cwd });
      expect(existsSync(join(result.targetDir, "pnpm-workspace.yaml"))).toBe(true);
      const root = JSON.parse(readFileSync(join(result.targetDir, "package.json"), "utf8")) as {
        packageManager?: string;
      };
      expect(root.packageManager).toContain("pnpm");
      const policy = JSON.parse(readFileSync(join(result.targetDir, "package.json"), "utf8")).pnpm.overrides;
      expect(policy["semver@>=6.0.0 <6.3.2"]).toBe("6.3.2");
      expect(policy["semver@>=7.0.0 <7.8.6"]).toBe("7.8.6");
      expect(policy.semver).toBeUndefined();
    } finally {
      rmSync(cwd, { recursive: true, force: true });
    }
  });

  it("adapts npm projects with workspaces and npm scripts", () => {
    const cwd = mkdtempSync(join(tmpdir(), "openadminjs-adapt-"));
    try {
      const result = createProject({ ...BASE_OPTIONS, packageManager: "npm", projectName: "npm-app", cwd });
      expect(existsSync(join(result.targetDir, "pnpm-workspace.yaml"))).toBe(false);
      const root = JSON.parse(readFileSync(join(result.targetDir, "package.json"), "utf8")) as {
        workspaces?: string[];
        scripts?: Record<string, string>;
        overrides?: Record<string, string>;
        pnpm?: unknown;
      };
      expect(root.workspaces).toEqual(["apps/*", "packages/*"]);
      expect(root.scripts?.dev).toBe("node scripts/run-workspaces.mjs dev");
      expect(root.scripts?.start).toBe("node scripts/run-workspaces.mjs start");
      expect(existsSync(join(result.targetDir, "scripts", "run-workspaces.mjs"))).toBe(true);
      expect(root.scripts?.["db:migrate"]).toContain("--workspace=@openadminjs/api");
      expect(root.overrides?.["@nestjs/common"]).toBeUndefined();
      expect(root.overrides?.["@graphql-tools/utils"]).toBe("12.0.2");
      expect(root.overrides?.sharp).toBe("0.35.5");
      expect(root.overrides?.["semver@>=6.0.0 <6.3.2"]).toBe("6.3.2");
      expect(root.overrides?.["semver@>=7.0.0 <7.8.6"]).toBe("7.8.6");
      expect(root.overrides?.semver).toBeUndefined();
      expect(root.overrides?.["next@>=15.0.0 <15.5.29"]).toBeUndefined();
      expect(root.overrides?.next).toBeUndefined();
      expect(root.pnpm).toBeUndefined();

      const apiPkg = JSON.parse(readFileSync(join(result.targetDir, "apps", "api", "package.json"), "utf8")) as {
        dependencies: Record<string, string>;
      };
      expect(apiPkg.dependencies["@nestjs/common"]).toBe("11.1.21");
      const adminPkg = JSON.parse(readFileSync(join(result.targetDir, "apps", "admin", "package.json"), "utf8"));
      const webPkg = JSON.parse(readFileSync(join(result.targetDir, "apps", "web", "package.json"), "utf8"));
      expect(adminPkg.dependencies.next).toBe("15.5.29");
      expect(adminPkg.dependencies["next-intl"]).toBe("4.11.0");
      expect(webPkg.dependencies.next).toBe("15.5.29");
      // Exact prerelease versions link the generated local packages.
      expect(apiPkg.dependencies["@openadminjs/core"]).toBe(JSON.parse(readFileSync(join(result.targetDir, "packages", "core", "package.json"), "utf8")).version);
      expect(
        Object.values(apiPkg.dependencies).some((v) => v.startsWith("workspace:"))
      ).toBe(false);
    } finally {
      rmSync(cwd, { recursive: true, force: true });
    }
  });

  it("fails before writing manifests when the reviewed npm peer policy drifts", () => {
    const cwd = mkdtempSync(join(tmpdir(), "openadminjs-policy-drift-"));
    try {
      const {targetDir} = createProject({ ...BASE_OPTIONS, packageManager: "pnpm", projectName: "drift-app", cwd });
      const root = join(targetDir, "package.json");
      const admin = join(targetDir, "apps", "admin", "package.json");
      const pkg = JSON.parse(readFileSync(admin, "utf8"));
      pkg.dependencies.next = "^16.0.0";
      writeFileSync(admin, JSON.stringify(pkg));
      const rootBefore = readFileSync(root, "utf8");
      const adminBefore = readFileSync(admin, "utf8");
      expect(() => adaptProjectForPackageManager(targetDir, "npm")).toThrow(/Unexpected direct Next range/);
      expect(readFileSync(root, "utf8")).toBe(rootBefore);
      expect(readFileSync(admin, "utf8")).toBe(adminBefore);
      expect(existsSync(join(targetDir, "pnpm-workspace.yaml"))).toBe(true);
    } finally { rmSync(cwd, { recursive: true, force: true }); }
  });

  it("adapts yarn projects and pins exact local workspace versions", () => {
    const cwd = mkdtempSync(join(tmpdir(), "openadminjs-adapt-"));
    try {
      const result = createProject({ ...BASE_OPTIONS, packageManager: "yarn", projectName: "yarn-app", cwd });
      expect(existsSync(join(result.targetDir, "pnpm-workspace.yaml"))).toBe(false);
      const root = JSON.parse(readFileSync(join(result.targetDir, "package.json"), "utf8")) as {
        scripts?: Record<string, string>;
      };
      expect(root.scripts?.dev).toContain("yarn workspace @openadminjs/api dev");
      const policy = JSON.parse(readFileSync(join(result.targetDir, "package.json"), "utf8")).resolutions;
      expect(policy.react).toBe("19.2.5");
      expect(policy["react-dom"]).toBe("19.2.5");
      for (const path of ["**/@babel/core/semver","**/@babel/helper-compilation-targets/semver"]) expect(policy[path]).toBe("6.3.2");
      for (const path of ["**/bullmq/semver","**/jsonwebtoken/semver","**/fork-ts-checker-webpack-plugin/semver","**/storybook/semver","**/ts-loader/semver"]) expect(policy[path]).toBe("7.8.6");
      expect(policy.semver).toBeUndefined();

      const apiPkg = JSON.parse(readFileSync(join(result.targetDir, "apps", "api", "package.json"), "utf8")) as {
        dependencies: Record<string, string>;
      };
      expect(apiPkg.dependencies["@openadminjs/core"]).toBe(JSON.parse(readFileSync(join(result.targetDir, "packages", "core", "package.json"), "utf8")).version);
    } finally {
      rmSync(cwd, { recursive: true, force: true });
    }
  });

  it("is a no-op for pnpm when called directly", () => {
    const dir = mkdtempSync(join(tmpdir(), "openadminjs-adapt-"));
    try {
      writeFileSync(
        join(dir, "package.json"),
        `${JSON.stringify({ name: "x", scripts: { dev: "pnpm dev" }, packageManager: "pnpm@9.15.0" }, null, 2)}\n`
      );
      writeFileSync(join(dir, "pnpm-workspace.yaml"), "packages:\n  - apps/*\n");
      adaptProjectForPackageManager(dir, "pnpm");
      expect(existsSync(join(dir, "pnpm-workspace.yaml"))).toBe(true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
