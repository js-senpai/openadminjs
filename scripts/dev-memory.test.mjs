import { test } from "node:test";
import assert from "node:assert/strict";
import { withNodeHeapLimit } from "./dev-memory.mjs";

test("adds a bounded development heap while preserving caller Node options", () => {
  assert.deepEqual(withNodeHeapLimit({ NODE_OPTIONS: "--trace-warnings" }, 768), {
    NODE_OPTIONS: "--trace-warnings --max-old-space-size=768"
  });
  assert.deepEqual(withNodeHeapLimit({ NODE_OPTIONS: "--max-old-space-size=4096 --trace-warnings" }, 768), {
    NODE_OPTIONS: "--trace-warnings --max-old-space-size=768"
  });
  assert.deepEqual(withNodeHeapLimit({}, 1024), { NODE_OPTIONS: "--max-old-space-size=1024" });
});
