import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createHash } from 'node:crypto';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runtimeNames } from '../runtime-inventory.mjs';
import * as runtimeArtifacts from './runtime-artifacts.mjs';
import { member, archive } from './runtime-members.fixture.mjs';
import { canonicalNpmRepository } from './npm-provenance.mjs';
const repository = directory => ({ type: 'git', url: canonicalNpmRepository, directory });
import { inspectCandidateRegistry, verifiedCandidateEntries } from './candidate-registry.mjs';

function fixture(t, nodeEngine = '>=20') {
  const root = mkdtempSync(join(tmpdir(), 'oa-registry-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const runtime = join(root, 'runtime');
  const cli = join(root, 'cli');
  mkdirSync(runtime); mkdirSync(cli);
  const manifest = {};
  function writePackage(dir, name, version, engine = nodeEngine) {
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'package.json'), JSON.stringify({ name, version, ...(engine === undefined ? {} : { engines: { node: engine } }) }));
  }
  const hash = bytes => createHash('sha256').update(bytes).digest('hex');
  for (const id of runtimeNames) {
    const name = '@openadminjs/' + id;
    const version = '0.2.0-rc.2';
    writePackage(join(root, 'packages', id), name, version);
    const file = 'openadminjs-' + id + '-' + version + '.tgz';
    const bytes = archive([member('package/package.json', JSON.stringify({ name, version, dependencies: {}, engines: { node: nodeEngine }, repository: repository('packages/' + id) })), member('package/dist/index.js', 'export {};')]);
    writeFileSync(join(runtime, file), bytes);
    manifest[name] = { version, archive: file, sha256: hash(bytes), dependencies: {} };
  }
  writeFileSync(join(runtime, 'runtime-manifest.json'), JSON.stringify(manifest));
  const cliVersion = '0.3.0-rc.2';
  writePackage(join(root, 'packages/cli'), 'openadminjs', cliVersion, nodeEngine);
  const cliName = 'openadminjs-' + cliVersion + '.tgz';
  const versions = Object.fromEntries(Object.entries(manifest).map(([name, entry]) => [name, entry.version]));
  function writeCli(name = 'openadminjs', bundledVersions = versions, sourceVersions = versions, engine = nodeEngine, sourceEngine = nodeEngine, repo = repository('packages/cli')) {
    const members = [member('package/package.json', JSON.stringify({ name, version: cliVersion, ...(engine === null ? {} : { engines: { node: engine } }), repository: repo })), member('package/dist/index.js', 'export {};')];
    if (bundledVersions !== null) members.push(member('package/template/runtime-versions.json', JSON.stringify(bundledVersions)));
    for (const [id, version] of Object.entries(sourceVersions)) {
      members.push(member('package/template/packages/' + id.slice('@openadminjs/'.length) + '/package.json', JSON.stringify({ name: id, version, ...(sourceEngine === null ? {} : { engines: { node: sourceEngine } }) })));
    }
    const bytes = archive(members);
    writeFileSync(join(cli, cliName), bytes);
    writeFileSync(join(cli, 'SHA256SUMS'), hash(bytes) + '  ./' + cliName + '\n');
  }
  writeCli();
  function writeRuntime(name, engine, repo = repository('packages/' + name.slice('@openadminjs/'.length))) {
    const entry = manifest[name];
    const bytes = archive([member('package/package.json', JSON.stringify({ name, version: entry.version, dependencies: {}, ...(engine === null ? {} : { engines: { node: engine } }), repository: repo })), member('package/dist/index.js', 'export {};')]);
    writeFileSync(join(runtime, entry.archive), bytes);
    entry.sha256 = hash(bytes);
    writeFileSync(join(runtime, 'runtime-manifest.json'), JSON.stringify(manifest));
  }
  return { root, cli, runtime, manifest, versions, writeCli, writePackage, writeRuntime };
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
  assert.equal(report.collisionCheckPassed, false);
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

test('rejects stale bundled Prisma version before registry access', async t => {
  const f = fixture(t);
  f.writeCli('openadminjs', { ...f.versions, '@openadminjs/prisma': '0.2.0-rc.1' });
  let calls = 0;
  await assert.rejects(inspectCandidateRegistry(f.root, f.cli, f.runtime, async () => { calls++; return 'match'; }), /CLI runtime version inventory mismatch/);
  assert.equal(calls, 0);
});
test('rejects absent, incomplete or unexpected bundled runtime inventory', t => {
  const f = fixture(t);
  const { ['@openadminjs/prisma']: omitted, ...incomplete } = f.versions;
  for (const versions of [null, [], incomplete, { ...f.versions, '@openadminjs/unknown': '1.0.0' }]) {
    f.writeCli('openadminjs', versions);
    assert.throws(() => verifiedCandidateEntries(f.root, f.cli, f.runtime), /CLI runtime version inventory/);
  }
});
test('accepts exact bundled versions regardless of key order', t => {
  const f = fixture(t);
  f.writeCli('openadminjs', Object.fromEntries(Object.entries(f.versions).reverse()));
  assert.equal(verifiedCandidateEntries(f.root, f.cli, f.runtime).length, 14);
});

test('rejects a stale or missing bundled source package manifest despite a correct runtime map', t => {
  const f = fixture(t);
  const { ['@openadminjs/prisma']: omitted, ...incomplete } = f.versions;
  for (const sources of [{ ...f.versions, '@openadminjs/prisma': '0.2.0-rc.1' }, incomplete]) {
    f.writeCli('openadminjs', f.versions, sources);
    assert.throws(() => verifiedCandidateEntries(f.root, f.cli, f.runtime), /CLI bundled source identity/);
  }
});

test('rejects stale or missing CLI engine metadata before registry access', async t => {
  const f = fixture(t);
  for (const engine of ['>=22.15.0', null]) {
    f.writeCli('openadminjs', f.versions, f.versions, engine);
    let calls = 0;
    await assert.rejects(inspectCandidateRegistry(f.root, f.cli, f.runtime, async () => { calls++; return 'match'; }), /CLI engine mismatch/);
    assert.equal(calls, 0);
  }
});
test('rejects stale or missing runtime engine metadata despite valid checksums', async t => {
  const f = fixture(t);
  for (const engine of ['>=22.15.0', null]) {
    f.writeRuntime('@openadminjs/core', engine);
    let calls = 0;
    await assert.rejects(inspectCandidateRegistry(f.root, f.cli, f.runtime, async () => { calls++; return 'match'; }), /Runtime engine mismatch/);
    assert.equal(calls, 0);
  }
});
test('accepts a hypothetical coordinated engine range without hardcoding the current floor', t => {
  const f = fixture(t, '^22.15.0 || ^24.0.0');
  assert.equal(verifiedCandidateEntries(f.root, f.cli, f.runtime).length, 14);
});


test('publication input verification needs only tracked manifests and matching runtime archives', t => {
  const f = fixture(t);
  rmSync(f.cli, { recursive: true });
  const result = runtimeArtifacts.verifyTrackedRuntimeArtifacts(f.root, f.runtime);
  assert.equal(result.files.size, 13);
  assert.deepEqual(result.versions, f.versions);
  assert.equal(result.cli.nodeEngine, '>=20');
});
test('publication input verification rejects an older complete runtime set', t => {
  const f = fixture(t);
  f.writePackage(join(f.root, 'packages/prisma'), '@openadminjs/prisma', '0.2.0-rc.3');
  assert.equal(runtimeArtifacts.verifyRuntimeArtifacts(f.runtime).files.size, 13);
  assert.throws(() => runtimeArtifacts.verifyTrackedRuntimeArtifacts(f.root, f.runtime), /Candidate runtime version mismatch/);
});
test('publication input verification rejects stale or missing engine despite valid checksums', t => {
  const f = fixture(t);
  for (const engine of ['>=22.15.0', null]) {
    f.writeRuntime('@openadminjs/core', engine);
    assert.equal(runtimeArtifacts.verifyRuntimeArtifacts(f.runtime).files.size, 13);
    assert.throws(() => runtimeArtifacts.verifyTrackedRuntimeArtifacts(f.root, f.runtime), /Runtime engine mismatch/);
  }
});

test('rejects source manifest engine drift before publication or registry lookup', async t => {
  const f = fixture(t, '^22.15.0 || ^24.0.0');
  f.writePackage(join(f.root, 'packages/core'), '@openadminjs/core', '0.2.0-rc.2', '>=20');
  assert.throws(() => runtimeArtifacts.verifyTrackedRuntimeArtifacts(f.root, f.runtime), /Runtime engine metadata mismatch: core/);
  let calls = 0;
  await assert.rejects(inspectCandidateRegistry(f.root, f.cli, f.runtime, async () => { calls++; return 'match'; }), /Runtime engine metadata mismatch: core/);
  assert.equal(calls, 0);
});

test('rejects stale or missing bundled source engines despite valid checksums', async t => {
  const f = fixture(t, '^22.15.0 || ^24.0.0');
  for (const engine of ['>=20', null]) {
    f.writeCli('openadminjs', f.versions, f.versions, '^22.15.0 || ^24.0.0', engine);
    let calls = 0;
    await assert.rejects(inspectCandidateRegistry(f.root, f.cli, f.runtime, async () => { calls++; return 'match'; }), /CLI bundled source engine mismatch/);
    assert.equal(calls, 0);
  }
});

test('prepublication collision check permits absent versions without claiming registry readiness', async t => {
  const f = fixture(t);
  for (const status of ['missing', 'match']) {
    const report = await inspectCandidateRegistry(f.root, f.cli, f.runtime, async () => status);
    assert.equal(report.collisionCheckPassed, true);
    assert.equal(report.registryReady, status === 'match');
  }
  const mixed = await inspectCandidateRegistry(f.root, f.cli, f.runtime, async ({ name }) => name === 'openadminjs' ? 'missing' : 'match');
  assert.equal(mixed.collisionCheckPassed, true);
  assert.equal(mixed.registryReady, false);
});

test('prepublication collision check fails closed for every ambiguous or conflicting response', async t => {
  const f = fixture(t);
  for (const status of ['mismatch', 'unknown', undefined, 'unexpected']) {
    const report = await inspectCandidateRegistry(f.root, f.cli, f.runtime, async ({ name }) => name === 'openadminjs' ? status : 'missing');
    assert.equal(report.collisionCheckPassed, false);
    assert.equal(report.registryReady, false);
    assert.equal(report.packages.length, 14);
  }
});

test('CLI publication requires all thirteen matching public runtimes', async t => {
  const f = fixture(t);
  const lookup = async ({ name }) => name === 'openadminjs' ? 'missing' : 'match';
  assert.equal((await inspectCandidateRegistry(f.root, f.cli, f.runtime, lookup)).cliPublication, 'publish');
  assert.equal((await inspectCandidateRegistry(f.root, f.cli, f.runtime, async () => 'match')).cliPublication, 'already-published');
  for (const status of ['missing', 'unknown', 'mismatch']) {
    const report = await inspectCandidateRegistry(f.root, f.cli, f.runtime, async entry => entry.name === '@openadminjs/core' ? status : lookup(entry));
    assert.equal(report.cliPublication, 'blocked');
  }
  for (const status of ['unknown', 'mismatch']) {
    const report = await inspectCandidateRegistry(f.root, f.cli, f.runtime, async ({ name }) => name === 'openadminjs' ? status : 'match');
    assert.equal(report.cliPublication, 'blocked');
  }
});

test('current-candidate archive verification rejects missing, redirected or wrong runtime repository before registry access', async t => {
  const f = fixture(t);
  for (const repo of [null, { ...repository('packages/core'), url: 'git+https://github.com/js-senpai/open-admin-js.git' }, repository('packages/resource'), { ...repository('packages/core'), type: 'svn' }]) {
    f.writeRuntime('@openadminjs/core', '>=20', repo);
    // Historical verification intentionally remains usable for older exact artifacts.
    assert.equal(runtimeArtifacts.verifyRuntimeArtifacts(f.runtime).files.size, 13);
    let calls = 0;
    await assert.rejects(inspectCandidateRegistry(f.root, f.cli, f.runtime, async () => { calls++; return 'match'; }), /Candidate repository metadata mismatch: packages\/core/);
    assert.equal(calls, 0);
  }
});

test('rejects a stale or missing embedded CLI repository with valid checksum before lookup', async t => {
  const f = fixture(t);
  for (const repo of [null, { ...repository('packages/cli'), url: 'git+https://github.com/js-senpai/open-admin-js.git' }, repository('packages/core')]) {
    f.writeCli('openadminjs', f.versions, f.versions, '>=20', '>=20', repo);
    let calls = 0;
    await assert.rejects(inspectCandidateRegistry(f.root, f.cli, f.runtime, async () => { calls++; return 'match'; }), /Candidate repository metadata mismatch: packages\/cli/);
    assert.equal(calls, 0);
  }
});
