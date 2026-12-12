import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { readRuntimePackages, runtimeVersions } from './runtime-inventory.mjs';

const names = ['resource', 'core', 'auth', 'permissions', 'plugin-sdk', 'storage', 'queue', 'notifications', 'mail', 'payments', 'nest', 'admin-client', 'prisma'];
function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'oa-runtime-inventory-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const name of names) {
    const dir = join(root, 'packages', name);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'package.json'), JSON.stringify({ name: '@openadminjs/' + name, version: '0.2.0-rc.2', dependencies: {} }));
  }
  return root;
}
function replace(root, name, value) {
  writeFileSync(join(root, 'packages', name, 'package.json'), JSON.stringify(value));
}

test('reads the complete ordered inventory without a generated CLI template', t => {
  const root = fixture(t);
  replace(root, 'core', { name: '@openadminjs/core', version: '0.2.0-rc.1', dependencies: { '@openadminjs/resource': 'workspace:*' } });
  const packages = readRuntimePackages(root);
  assert.deepEqual(Object.keys(packages), names);
  assert.equal(packages.core.dependencies['@openadminjs/resource'], 'workspace:*');
  assert.deepEqual(runtimeVersions(packages), Object.fromEntries(names.map(name => ['@openadminjs/' + name, name === 'core' ? '0.2.0-rc.1' : '0.2.0-rc.2'])));
});
test('rejects a missing manifest', t => {
  const root = fixture(t);
  rmSync(join(root, 'packages', 'core', 'package.json'));
  assert.throws(() => readRuntimePackages(root), /core/);
});
test('rejects a mismatched or duplicate package identity', t => {
  const root = fixture(t);
  replace(root, 'core', { name: '@openadminjs/resource', version: '0.2.0-rc.2' });
  assert.throws(() => readRuntimePackages(root), /core/);
});
test('rejects an absent, non-string or unsafe version', t => {
  const root = fixture(t);
  for (const version of [undefined, 2, '', 'latest', '../bad', '0.2.0/rc']) {
    replace(root, 'core', { name: '@openadminjs/core', version });
    assert.throws(() => readRuntimePackages(root), /core/);
  }
});
test('rejects malformed JSON', t => {
  const root = fixture(t);
  writeFileSync(join(root, 'packages', 'core', 'package.json'), '{');
  assert.throws(() => readRuntimePackages(root), /core/);
});
test('ignores unrelated workspace packages', t => {
  const root = fixture(t);
  mkdirSync(join(root, 'packages', 'cli'));
  replace(root, 'cli', { name: 'openadminjs', version: '0.3.0-rc.2' });
  assert.equal(Object.keys(readRuntimePackages(root)).length, 13);
});
