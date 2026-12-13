import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import * as inventory from './runtime-inventory.mjs';

function fixture(t, nodeEngine = '^22.15.0 || ^24.0.0') {
  const root = mkdtempSync(join(tmpdir(), 'oa-runtime-engine-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  function write(name, engine) {
    const dir = join(root, 'packages', name);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'package.json'), JSON.stringify({
      name: name === 'cli' ? 'openadminjs' : '@openadminjs/' + name,
      version: name === 'cli' ? '0.3.0-rc.3' : '0.2.0-rc.3',
      engines: engine === undefined ? undefined : { node: engine },
    }));
  }
  write('cli', nodeEngine);
  for (const name of inventory.runtimeNames) write(name, nodeEngine);
  return { root, write };
}

test('all thirteen tracked runtime engines match the CLI contract', t => {
  const { root } = fixture(t);
  const { cli, packages } = inventory.readReleaseInventory(root);
  assert.equal(cli.nodeEngine, '^22.15.0 || ^24.0.0');
  assert.equal(Object.keys(packages).length, 13);
});

test('rejects every runtime with missing, stale or malformed engine metadata', t => {
  const { root, write } = fixture(t);
  for (const name of inventory.runtimeNames) {
    for (const engine of [undefined, '>=20', 22, '^22.15.0 || ^24.0.0 ']) {
      write(name, engine);
      assert.throws(() => inventory.readReleaseInventory(root), new RegExp('Runtime engine metadata mismatch: ' + name));
    }
    write(name, '^22.15.0 || ^24.0.0');
  }
});

test('supports a coordinated future contract without hardcoding an engine or package version', t => {
  const { root } = fixture(t, '^24.0.0 || ^26.0.0');
  assert.equal(inventory.readReleaseInventory(root).cli.nodeEngine, '^24.0.0 || ^26.0.0');
});
