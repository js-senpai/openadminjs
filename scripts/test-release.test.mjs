import assert from 'node:assert/strict';
import { test } from 'node:test';
import { releaseTestFiles } from './test-release.mjs';

const portable = ['scripts/test-release.test.mjs', 'scripts/runtime-inventory.test.mjs', 'scripts/ai/registry-integrity.test.mjs', 'scripts/ai/runtime-release-plan.test.mjs'];
const all = [...portable, 'scripts/ai/candidate-registry.test.mjs', 'scripts/ai/provider-archive-check.test.mjs'];

test('Linux workspace runs every release regression', () => {
  assert.deepEqual(releaseTestFiles({ workspace: true, platform: 'linux' }), all);
});
test('non-Linux workspace preserves portable regressions', () => {
  for (const platform of ['darwin', 'win32']) assert.deepEqual(releaseTestFiles({ workspace: true, platform }), portable);
});
test('explicit release mode never silently omits archive regressions', () => {
  for (const platform of ['linux', 'darwin', 'win32']) assert.deepEqual(releaseTestFiles({ workspace: false, platform }), all);
});
