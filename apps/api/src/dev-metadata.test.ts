import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("development compiler", () => {
  it("uses the Nest compiler with decorator metadata in watch mode", () => {
    const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")) as { scripts: { dev: string } };
    const config = JSON.parse(readFileSync(new URL("../tsconfig.json", import.meta.url), "utf8")) as { compilerOptions: { emitDecoratorMetadata: boolean } };
    expect(pkg.scripts.dev).toBe("nest start --watch");
    expect(config.compilerOptions.emitDecoratorMetadata).toBe(true);
  });
});
