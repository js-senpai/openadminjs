import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("development compiler", () => {
  it("uses the Nest compiler with decorator metadata in watch mode", () => {
    const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")) as { scripts: { dev: string } };
    const config = JSON.parse(readFileSync(new URL("../tsconfig.json", import.meta.url), "utf8")) as { compilerOptions: { emitDecoratorMetadata: boolean } };
    expect(pkg.scripts.dev).toBe("node scripts/dev.mjs");
    const launcher = readFileSync(new URL("../scripts/dev.mjs", import.meta.url), "utf8");
    expect(launcher).toContain('@nestjs/cli/bin/nest.js');
    expect(launcher).toContain('"start", "--watch"');
    expect(launcher).toContain('NODE_ENV: process.env.NODE_ENV || "development"');
    expect(config.compilerOptions.emitDecoratorMetadata).toBe(true);
  });
});

it("documents the local checkout setup and refund route", () => {
  const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");
  const readme = read("../../../README.md");
  const guide = read("../../../docs/payment-providers-and-mcp.md");
  const controller = read("./admin/admin.controller.ts");
  expect(readme).toContain("OPENADMIN_COMMERCE_ENABLED=1");
  expect(readme).toContain("pnpm --filter @openadminjs/web dev");
  expect(controller).toContain('@Post("orders/:id/refund")');
  expect(guide).toContain("POST /admin/resources/orders/:id/refund");
});
