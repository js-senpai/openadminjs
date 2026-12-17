import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";
import { createProject, type CreateProjectOptions } from "./create-project.js";

const base = {
  projectName: "deployable",
  superadminEmail: "admin@example.test",
  superadminPassword: "example-fixture-only",
  jwtSecret: "fixture-access-token",
  jwtRefreshSecret: "fixture-refresh-token",
  adminOrigin: "http://localhost:3000",
  apiPort: "4000",
  git: false,
  install: false,
  packageManager: "pnpm",
  database: "postgresql",
  databaseUrl: "postgresql://fixture@localhost:5432/fixture"
} as const;

function withProject(options: CreateProjectOptions, test: (target: string) => void) {
  const cwd = mkdtempSync(join(tmpdir(), "openadminjs-deployment-"));
  try {
    test(createProject({ ...base, ...options, projectName: base.projectName, cwd }).targetDir);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}

const deploymentFiles = ["Dockerfile", "compose.yaml", ".env.production.example"];

it("keeps the frozen Compose reference and explains a missing project lockfile", () => {
  withProject({}, target => {
    for (const file of deploymentFiles) expect(existsSync(join(target, file)), file).toBe(true);
    expect(existsSync(join(target, "pnpm-lock.yaml"))).toBe(false);
    const recipe = readFileSync(join(target, "Dockerfile"), "utf8");
    const preflight = recipe.indexOf("test -s pnpm-lock.yaml");
    expect(preflight).toBeGreaterThan(-1);
    expect(preflight).toBeLessThan(recipe.indexOf("RUN pnpm install --frozen-lockfile"));
    expect(recipe).toContain("pnpm install --lockfile-only --no-frozen-lockfile");
    expect(readFileSync(join(target, "README.md"), "utf8")).toContain("pnpm install --lockfile-only --no-frozen-lockfile");
    expect(readFileSync(join(target, ".dockerignore"), "utf8")).toContain("**/.env.*");
    expect(readFileSync(join(target, ".env.production.example"), "utf8")).not.toContain(base.jwtSecret);
    const compose = readFileSync(join(target, "compose.yaml"), "utf8");
    const admin = compose.split("\n  admin:\n")[1]?.split("\nvolumes:\n")[0];
    expect(admin).toContain("healthcheck:");
    expect(admin).toContain("http://127.0.0.1:3000/login");
  });
});

it.each([
  { packageManager: "npm" }, { packageManager: "yarn" },
  { database: "mysql", databaseUrl: "mysql://fixture@localhost:3306/fixture" },
  { database: "sqlite", databaseUrl: "file:./fixture.db" },
  { runtimeMode: "registry" }
] satisfies CreateProjectOptions[])("does not ship a mismatched deployment for %o", options => {
  withProject(options, target => {
    for (const file of deploymentFiles) expect(existsSync(join(target, file)), file).toBe(false);
    expect(readFileSync(join(target, "README.md"), "utf8")).toContain("does not include the Docker Compose reference");
    expect(readFileSync(join(target, ".dockerignore"), "utf8")).toContain("**/.env.*");
  });
});

it("preserves the Dockerfile supplied by a custom template", () => {
  const templateDir = mkdtempSync(join(tmpdir(), "openadminjs-custom-deployment-"));
  try {
    writeFileSync(join(templateDir, "package.json"), '{"name":"custom","private":true}');
    writeFileSync(join(templateDir, "Dockerfile"), "FROM scratch\n");
    withProject({ templateDir, database: "sqlite", databaseUrl: "file:./fixture.db" }, target => {
      expect(readFileSync(join(target, "Dockerfile"), "utf8")).toBe("FROM scratch\n");
    });
  } finally {
    rmSync(templateDir, { recursive: true, force: true });
  }
});
