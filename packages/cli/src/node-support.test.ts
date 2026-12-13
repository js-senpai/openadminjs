import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "vitest";
import * as support from "./node-support.js";

const supported = ["22.15.0", "22.15.1", "22.99.99", "24.0.0", "24.99.99"];
const unsupported = ["20.19.0", "21.0.0", "22.0.0", "22.14.99", "23.0.0", "25.0.0", "26.0.0", "22", "22.15", "22.15.0-rc.1", "v22.15.0", "22.015.0", "22.15.0\n", ""];

test("accepts only the approved Node release lines at the exact boundary", () => {
  for (const version of supported) {
    assert.equal(support.isSupportedNode(version), true, version);
    assert.doesNotThrow(() => support.assertSupportedNode(version));
  }
});
test("rejects retired, untested and malformed versions with upgrade guidance", () => {
  for (const version of unsupported) {
    assert.equal(support.isSupportedNode(version), false, version);
    assert.throws(() => support.assertSupportedNode(version), /22\.15\.0.*24/);
  }
});
test("keeps the CLI, workspace and generated scaffold engine metadata aligned", () => {
  for (const path of ["../package.json", "../../../package.json", "../template/package.json"]) {
    const pkg = JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));
    assert.equal(pkg.engines.node, support.NODE_ENGINE_RANGE, path);
  }
});
