import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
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

  it("accepts disabled Redis while still rejecting missing required secrets", async () => {
    scaffoldHealthyProject(dir);
    const path = join(dir, "apps", "api", ".env");
    const env = readFileSync(path, "utf8").replace(/^REDIS_URL=.*$/m, "REDIS_URL=");
    for (const content of [env, env.replace(/^REDIS_URL=.*\n/m, "")]) {
      writeFileSync(path, content);
      const {results, ok} = await runDoctorChecks(dir, {skipNetwork:true});
      expect(status(results,"env-vars")).toBe("pass");
      expect(status(results,"redis")).toBe("pass");
      expect(ok).toBe(true);
    }
    writeFileSync(path, env.replace(/^JWT_SECRET=.*$/m, "JWT_SECRET="));
    expect(status((await runDoctorChecks(dir,{skipNetwork:true})).results,"env-vars")).toBe("fail");
  });

  it("runs the project-local Prisma CLI from apps/api with an absolute schema path", async () => {
    scaffoldHealthyProject(dir);
    const api = join(dir,"apps","api");
    writeFileSync(join(api,"prisma.config.ts"), "// fixture");
    const pkg = join(api,"node_modules","prisma");
    mkdirSync(pkg,{recursive:true});
    writeFileSync(join(pkg,"package.json"), JSON.stringify({name:"prisma",bin:{prisma:"cli.cjs"}}));
    const probe = join(pkg,"cli.cjs");
    writeFileSync(probe, "const fs=require('node:fs'); const path=require('node:path'); if(!fs.existsSync('prisma.config.ts') || !fs.existsSync('.env') || process.argv[2]!=='validate' || process.argv[3]!=='--schema' || process.argv[4]!==path.resolve('../../prisma/schema.prisma')) process.exit(1);");
    expect(status((await runDoctorChecks(dir,{skipNetwork:true})).results,"prisma-validate")).toBe("pass");
    writeFileSync(probe, "console.error('private-validation-fixture'); process.exit(1);");
    const result=(await runDoctorChecks(dir,{skipNetwork:true})).results.find(r=>r.name==="prisma-validate");
    expect(result?.status).toBe("fail");
    expect(result?.message).not.toContain("private-validation-fixture");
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
