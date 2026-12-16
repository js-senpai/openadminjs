import assert from 'node:assert/strict';
import { test } from 'node:test';
import { releaseTestFiles, requireReleaseTestFiles } from './test-release.mjs';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const portable = ['scripts/test-release.test.mjs', 'scripts/runtime-inventory.test.mjs', 'scripts/runtime-engine.test.mjs', 'scripts/ai/registry-integrity.test.mjs', 'scripts/ai/runtime-release-plan.test.mjs', 'scripts/ai/current-registry-consumer.test.mjs', 'scripts/ai/registry-manager-lock.test.mjs', 'scripts/run-workspaces.test.mjs'];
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

test('missing mandatory test files fail before launching Node test runner', t => {
  const root = mkdtempSync(join(tmpdir(), 'oa-release-tests-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, 'scripts'));
  writeFileSync(join(root, 'scripts/exists.test.mjs'), '');
  assert.doesNotThrow(() => requireReleaseTestFiles(root, ['scripts/exists.test.mjs']));
  assert.throws(() => requireReleaseTestFiles(root, ['scripts/exists.test.mjs', 'scripts/missing.test.mjs']), /Missing mandatory release test/);
  assert.throws(() => requireReleaseTestFiles(root, ['scripts']), /Missing mandatory release test/);
});
