import { runInNewContext } from "node:vm";
import ts from "typescript";
import { expect, it } from "vitest";
import { renderPlugin } from "./plugin-template.js";

it("exports the generated plugin under the loader contract", () => {
  const source = renderPlugin("com.qa.gateway", "comQaGateway");
  const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  const exports: Record<string, { id: string }> = {};
  runInNewContext(js, { exports });
  expect(exports.openAdminPlugin).toBe(exports.comQaGatewayPlugin);
  expect(exports.openAdminPlugin?.id).toBe("com.qa.gateway");
});
