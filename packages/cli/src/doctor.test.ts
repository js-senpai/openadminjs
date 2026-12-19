import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { runDoctorChecks, type CheckResult } from "./doctor.js";
import { generateSecret } from "./secrets.js";

let dir: string;

function status(results: CheckResult[], name: string): string | undefined {
  return results.find((r) => r.name === name)?.status;
}

function scaffoldHealthyProject(root: string): void {
  writeFileSync(
    join(root, "package.json"),
    JSON.stringify(
      {
        name: "demo",
        packageManager: "pnpm@9.15.0",
        scripts: { dev: "x", build: "x", test: "x", "db:migrate": "x", "db:seed": "x" }
      },
      null,
      2
    )
  );
  writeFileSync(join(root, ".gitignore"), "node_modules\n.env\n.env.*\n!.env.example\n");
  writeFileSync(join(root, "pnpm-lock.yaml"), "lockfileVersion: '9.0'\n");
  mkdirSync(join(root, "prisma", "migrations"), { recursive: true });
  writeFileSync(
    join(root, "prisma", "schema.prisma"),
    'datasource db {\n  provider = "postgresql"\n  url = env("DATABASE_URL")\n}\n'
  );
  writeFileSync(join(root, "prisma", "migrations", "migration_lock.toml"), 'provider = "postgresql"\n');
  mkdirSync(join(root, "apps", "api"), { recursive: true });
  writeFileSync(
    join(root, "apps", "api", ".env"),
    [
      "DATABASE_URL=postgresql://localhost:5432/demo?schema=public",
      "REDIS_URL=redis://localhost:6379",
      `JWT_SECRET=${generateSecret()}`,
      `JWT_REFRESH_SECRET=${generateSecret()}`,
      "SUPERADMIN_PASSWORD=a-strong-enough-password"
    ].join("\n") + "\n"
  );
  mkdirSync(join(root, "node_modules"), { recursive: true });
}

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "oaj-doctor-"));
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe("runDoctorChecks", () => {
  it.skipIf(process.platform === "win32")("reports actionable missing PostgreSQL privileges without printing database errors", async () => {
    scaffoldHealthyProject(dir);
    const bin = join(dir, "node_modules", ".bin");
    mkdirSync(bin, { recursive: true });
    writeFileSync(join(bin, "prisma"), "#!/usr/bin/env node\nconst fs=require('node:fs');const s=fs.readFileSync(0,'utf8');if(s.includes('rolcreatedb')){process.stderr.write('OPENADMINJS_MISSING_PRIVILEGES:schema-create,createdb');process.exit(1)}\n", { mode: 0o755 });
    const report = await runDoctorChecks(dir);
    const check = report.results.find(result => result.name === "postgres-privileges");
    expect(check?.status).toBe("fail");
    expect(check?.message).toContain("GRANT USAGE, CREATE ON SCHEMA public");
    expect(check?.message).toContain("CREATEDB");
    expect(check?.message).not.toContain("postgresql://");
  });

  it("reports the same Node floor as project creation", async () => {
    const descriptor = Object.getOwnPropertyDescriptor(process.versions, "node")!;
    try {
      for (const [version, expected] of [["20.19.0", "fail"], ["22.14.99", "fail"], ["22.15.0", "pass"], ["24.0.0", "pass"], ["26.0.0", "fail"]] as const) {
        Object.defineProperty(process.versions, "node", { ...descriptor, value: version });
        const report = await runDoctorChecks(dir, { skipNetwork: true });
        expect(status(report.results, "node-version")).toBe(expected);
      }
    } finally {
      Object.defineProperty(process.versions, "node", descriptor);
    }
  });

  it("passes core checks for a healthy project", async () => {
    scaffoldHealthyProject(dir);
    const { results, ok } = await runDoctorChecks(dir, { skipNetwork: true });
    expect(status(results, "prisma-schema")).toBe("pass");
    expect(status(results, "env-file")).toBe("pass");
    expect(status(results, "env-vars")).toBe("pass");
    expect(status(results, "root-scripts")).toBe("pass");
    expect(status(results, "gitignore")).toBe("pass");
    expect(status(results, "migration-provider")).toBe("pass");
    expect(status(results, "secrets")).toBe("pass");
    expect(status(results, "lockfiles")).toBe("pass");
    expect(ok).toBe(true);
  });

  it.skipIf(process.platform === "win32")("passes the project database URL to Prisma and does not require Redis", async () => {
    scaffoldHealthyProject(dir);
    const file = join(dir, "apps/api/.env");
    const bin = join(dir, "node_modules/.bin");
    mkdirSync(bin, { recursive: true });
    writeFileSync(file, [
      'DATABASE_URL="file:./doctor-fixture.db" # project URL',
      `JWT_SECRET=${generateSecret()}`,
      `JWT_REFRESH_SECRET=${generateSecret()}`
    ].join("\n") + "\n");
    writeFileSync(join(bin, "prisma"),
      "#!/usr/bin/env node\nprocess.exit(process.env.DATABASE_URL === process.env.QA_EXPECT_DATABASE_URL ? 0 : 42);\n",
      { mode: 0o755 });
    vi.stubEnv("DATABASE_URL", undefined);
    vi.stubEnv("REDIS_URL", undefined);
    vi.stubEnv("QA_EXPECT_DATABASE_URL", "file:./doctor-fixture.db");
    try {
      let report = await runDoctorChecks(dir, { skipNetwork: true });
      expect(status(report.results, "env-vars")).toBe("pass");
      expect(status(report.results, "prisma-validate")).toBe("pass");
      vi.stubEnv("DATABASE_URL", "file:./doctor-override.db");
      vi.stubEnv("QA_EXPECT_DATABASE_URL", "file:./doctor-override.db");
      report = await runDoctorChecks(dir, { skipNetwork: true });
      expect(status(report.results, "prisma-validate")).toBe("pass");
    } finally { vi.unstubAllEnvs(); }
  });

  it("fails an unprepared project (missing schema, env, node_modules, gitignore)", async () => {
    writeFileSync(join(dir, "package.json"), JSON.stringify({ name: "x", scripts: {} }));
    const { results, ok } = await runDoctorChecks(dir, { skipNetwork: true });
    expect(status(results, "prisma-schema")).toBe("fail");
    expect(status(results, "env-file")).toBe("fail");
    expect(status(results, "node-modules")).toBe("fail");
    expect(status(results, "gitignore")).toBe("fail");
    expect(ok).toBe(false);
  });

  it("detects provider mismatch between schema and migration_lock", async () => {
    scaffoldHealthyProject(dir);
    writeFileSync(join(dir, "prisma", "migrations", "migration_lock.toml"), 'provider = "mysql"\n');
    const { results, ok } = await runDoctorChecks(dir, { skipNetwork: true });
    expect(status(results, "migration-provider")).toBe("fail");
    expect(ok).toBe(false);
  });

  it("detects weak/default secrets", async () => {
    scaffoldHealthyProject(dir);
    writeFileSync(
      join(dir, "apps", "api", ".env"),
      "DATABASE_URL=postgresql://localhost:5432/demo\nREDIS_URL=redis://localhost:6379\nJWT_SECRET=secret\nJWT_REFRESH_SECRET=secret\n"
    );
    const { results, ok } = await runDoctorChecks(dir, { skipNetwork: true });
    expect(status(results, "secrets")).toBe("fail");
    expect(ok).toBe(false);
  });

  it("passes doctor for a healthy SQLite project (no migration lock, file URL)", async () => {
    writeFileSync(
      join(dir, "package.json"),
      JSON.stringify(
        {
          name: "sqlite-demo",
          packageManager: "pnpm@9.15.0",
          scripts: { dev: "x", build: "x", test: "x", "db:migrate": "x", "db:seed": "x" }
        },
        null,
        2
      )
    );
    writeFileSync(join(dir, ".gitignore"), "node_modules\n.env\n.env.*\n!.env.example\n*.db\n");
    writeFileSync(join(dir, "pnpm-lock.yaml"), "lockfileVersion: '9.0'\n");
    mkdirSync(join(dir, "prisma"), { recursive: true });
    writeFileSync(
      join(dir, "prisma", "schema.prisma"),
      'datasource db {\n  provider = "sqlite"\n  url      = env("DATABASE_URL")\n}\n'
    );
    mkdirSync(join(dir, "apps", "api"), { recursive: true });
    writeFileSync(
      join(dir, "apps", "api", ".env"),
      [
        "DATABASE_URL=file:./dev.db",
        "REDIS_URL=redis://localhost:6379",
        `JWT_SECRET=${generateSecret()}`,
        `JWT_REFRESH_SECRET=${generateSecret()}`,
        "SUPERADMIN_PASSWORD=a-strong-enough-password"
      ].join("\n") + "\n"
    );
    mkdirSync(join(dir, "node_modules"), { recursive: true });

    const { results, ok } = await runDoctorChecks(dir, { skipNetwork: true });
    expect(status(results, "prisma-schema")).toBe("pass");
    expect(status(results, "env-file")).toBe("pass");
    expect(status(results, "secrets")).toBe("pass");
    // No migration_lock.toml for fresh SQLite projects — check is skipped, not failed
    expect(status(results, "migration-provider")).toBeUndefined();
    expect(ok).toBe(true);
  });
});
