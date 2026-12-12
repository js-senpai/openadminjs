import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createHash } from 'node:crypto';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runtimeNames } from '../runtime-inventory.mjs';
import { member, archive } from './runtime-members.fixture.mjs';
import { inspectCandidateRegistry, verifiedCandidateEntries } from './candidate-registry.mjs';

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'oa-registry-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const runtime = join(root, 'runtime');
  const cli = join(root, 'cli');
  mkdirSync(runtime); mkdirSync(cli);
  const manifest = {};
  function writePackage(dir, name, version) {
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'package.json'), JSON.stringify({ name, version }));
  }
  const hash = bytes => createHash('sha256').update(bytes).digest('hex');
  for (const id of runtimeNames) {
    const name = '@openadminjs/' + id;
    const version = '0.2.0-rc.2';
    writePackage(join(root, 'packages', id), name, version);
    const file = 'openadminjs-' + id + '-' + version + '.tgz';
    const bytes = archive([member('package/package.json', JSON.stringify({ name, version, dependencies: {} })), member('package/dist/index.js', 'export {};')]);
    writeFileSync(join(runtime, file), bytes);
    manifest[name] = { version, archive: file, sha256: hash(bytes), dependencies: {} };
  }
  writeFileSync(join(runtime, 'runtime-manifest.json'), JSON.stringify(manifest));
  const cliVersion = '0.3.0-rc.2';
  writePackage(join(root, 'packages/cli'), 'openadminjs', cliVersion);
  const cliName = 'openadminjs-' + cliVersion + '.tgz';
  function writeCli(name = 'openadminjs') {
    const bytes = archive([member('package/package.json', JSON.stringify({ name, version: cliVersion })), member('package/dist/index.js', 'export {};')]);
    writeFileSync(join(cli, cliName), bytes);
    writeFileSync(join(cli, 'SHA256SUMS'), hash(bytes) + '  ./' + cliName + '\n');
  }
  writeCli();
  return { root, cli, runtime, manifest, writeCli, writePackage };
}

test('verifies 14 archives on a clean checkout without generated template', t => {
  const f = fixture(t);
  const result = verifiedCandidateEntries(f.root, f.cli, f.runtime);
  assert.equal(result.length, 14);
  assert.equal(result[13].name, 'openadminjs');
  assert.equal(result[0].sha256, f.manifest['@openadminjs/resource'].sha256);
});
test('missing and mismatched versions block readiness without hiding other results', async t => {
  const f = fixture(t);
  const report = await inspectCandidateRegistry(f.root, f.cli, f.runtime, async ({ name }) => ({ '@openadminjs/resource': 'missing', '@openadminjs/core': 'mismatch', '@openadminjs/auth': 'unknown' })[name] ?? 'match');
  assert.equal(report.registryReady, false);
  assert.equal(report.packages.length, 14);
  assert.deepEqual(report.packages.slice(0, 3).map(p => p.status), ['missing', 'mismatch', 'unknown']);
  assert.equal((await inspectCandidateRegistry(f.root, f.cli, f.runtime, async () => 'match')).registryReady, true);
});
test('local runtime version drift fails before registry access', async t => {
  const f = fixture(t);
  f.writePackage(join(f.root, 'packages/core'), '@openadminjs/core', '0.2.0-rc.3');
  let calls = 0;
  await assert.rejects(inspectCandidateRegistry(f.root, f.cli, f.runtime, async () => { calls++; return 'match'; }), /version mismatch/);
  assert.equal(calls, 0);
});
test('rejects CLI embedded identity mismatch even with valid checksum', t => {
  const f = fixture(t);
  f.writeCli('other');
  assert.throws(() => verifiedCandidateEntries(f.root, f.cli, f.runtime), /CLI metadata mismatch/);
});
test('rejects changed runtime archive before any registry access', async t => {
  const f = fixture(t);
  writeFileSync(join(f.runtime, f.manifest['@openadminjs/core'].archive), 'changed');
  let calls = 0;
  await assert.rejects(inspectCandidateRegistry(f.root, f.cli, f.runtime, async () => { calls++; return 'match'; }), /checksum mismatch/);
  assert.equal(calls, 0);
});
