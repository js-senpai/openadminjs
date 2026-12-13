import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import * as inventory from './runtime-inventory.mjs';
const { readRuntimePackages, runtimeVersions } = inventory;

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

test('reads the advertised engine range from the tracked CLI identity', t => {
  const root = fixture(t);
  mkdirSync(join(root, 'packages', 'cli'));
  for (const node of ['>=20', '^22.15.0 || ^24.0.0']) {
    replace(root, 'cli', { name: 'openadminjs', version: '0.3.0-rc.2', engines: { node } });
    assert.deepEqual(inventory.readCliReleaseIdentity(root), { name: 'openadminjs', version: '0.3.0-rc.2', nodeEngine: node });
  }
});
test('rejects invalid tracked CLI identity or absent engine metadata', t => {
  const root = fixture(t);
  mkdirSync(join(root, 'packages', 'cli'));
  const good = { name: 'openadminjs', version: '0.3.0-rc.2', engines: { node: '>=20' } };
  for (const patch of [{ name: 'other' }, { version: 'latest' }, { engines: undefined }, { engines: { node: 20 } }, { engines: { node: '' } }, { engines: { node: ' >=20' } }]) {
    replace(root, 'cli', { ...good, ...patch });
    assert.throws(() => inventory.readCliReleaseIdentity(root), /Invalid tracked CLI identity or engine/);
  }
});

// Keep the package provenance metadata aligned with the canonical GitHub repository.
test('CLI and runtime packing use the canonical npm provenance repository', () => {
  const expected = 'git+https://github.com/js-senpai/openadminjs.git';
  const cli = JSON.parse(readFileSync(new URL('../packages/cli/package.json', import.meta.url), 'utf8'));
  assert.equal(cli.repository.url, expected);
  assert.equal(cli.bugs.url, 'https://github.com/js-senpai/openadminjs/issues');
  const pack = readFileSync(new URL('./pack-runtime.mjs', import.meta.url), 'utf8');
  assert.ok(pack.includes('url:' + JSON.stringify(expected)));
  assert.ok(!pack.includes('github.com/js-senpai/open-admin-js.git'));
});

test('canonical repository guard rejects redirects, missing values, non-git types and incorrect package directories', async () => {
  const { canonicalNpmRepository, assertCanonicalNpmRepository } = await import('./ai/npm-provenance.mjs');
  for (const directory of ['packages/cli', ...names.map(name => 'packages/' + name)]) {
    const repository = { type: 'git', url: canonicalNpmRepository, directory };
    assert.doesNotThrow(() => assertCanonicalNpmRepository({ repository }, directory));
    for (const bad of [undefined, null, canonicalNpmRepository, [], { ...repository, type: 'svn' }, { ...repository, directory: '../other' }, { ...repository, url: 'git+https://github.com/js-senpai/open-admin-js.git' }, { ...repository, url: canonicalNpmRepository + '/' }]) {
      assert.throws(() => assertCanonicalNpmRepository({ repository: bad }, directory), /Candidate repository metadata mismatch/);
    }
  }
});

test('release-only toolchain distinguishes direct OIDC and staged publishing requirements', async () => {
  const { requireReleaseToolchain } = await import('./ai/npm-release-toolchain.mjs');
  for (const [mode, node, npm] of [
    ['direct','22.14.0','11.5.1'], ['direct','24.0.0','11.15.0'],
    ['stage','24.0.0','11.15.0'], ['stage','24.15.0','12.2.0']
  ]) assert.doesNotThrow(() => requireReleaseToolchain(mode,node,npm));
  for (const [mode, node, npm] of [
    ['direct','22.13.9','11.5.1'], ['direct','24.0.0','11.5.0'],
    ['stage','24.0.0','11.14.9'], ['stage','24.0.0','11.15.0-beta.1'],
    ['direct','v24.0.0','11.5.1'], ['direct','24.0.0','11.05.1'],
    ['direct','24.0.0','11.9007199254740992.0'], ['other','24.0.0','12.2.0']
  ]) assert.throws(() => requireReleaseToolchain(mode,node,npm));
});
test('all manual publishing jobs gate the release runner before publishing', () => {
  for (const [name, mode, count] of [['publish-runtime','direct',1],['publish-cli','direct',2],['bootstrap-runtime','stage',1]]) {
    const workflow = readFileSync(new URL('../.github/workflows/'+name+'.yml', import.meta.url), 'utf8');
    const gate = 'node scripts/ai/npm-release-toolchain.mjs '+mode+' "$(npm --version)"';
    assert.equal(workflow.split(gate).length-1,count);
    assert.ok(workflow.indexOf(gate) < workflow.indexOf('      - name: '+(mode === 'stage' ? 'Stage missing package names' : name === 'publish-cli' ? 'Publish the exact tested archive' : 'Publish selected exact tested archives')));
  }
});
