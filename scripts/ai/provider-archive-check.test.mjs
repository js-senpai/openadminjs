import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createHash } from 'node:crypto';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runtimeNames } from '../runtime-inventory.mjs';
import { member, archive } from './runtime-members.fixture.mjs';
import { verifyArchiveScaffold } from './provider-archive-check.mjs';

function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'oa-provider-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const root = join(dir, 'scaffold'), reference = join(dir, 'reference');
  const copied = join(root, '.openadminjs-runtime');
  mkdirSync(copied, { recursive: true }); mkdirSync(reference); mkdirSync(join(root, 'packages'));
  const manifest = {}, pkg = { dependencies: {}, pnpm: { overrides: {} } }, ts = { compilerOptions: { paths: {} } };
  for (const id of runtimeNames) {
    const name = '@openadminjs/' + id, version = '0.2.0-rc.2';
    const file = 'openadminjs-' + id + '-' + version + '.tgz';
    const bytes = archive([member('package/package.json', JSON.stringify({ name, version, dependencies: {} })), member('package/dist/index.js', 'export {};')]);
    writeFileSync(join(reference, file), bytes); writeFileSync(join(copied, id + '.tgz'), bytes);
    manifest[name] = { version, archive: file, sha256: createHash('sha256').update(bytes).digest('hex'), dependencies: {} };
    pkg.dependencies[name] = version; pkg.pnpm.overrides[name] = 'file:./.openadminjs-runtime/' + id + '.tgz';
  }
  writeFileSync(join(reference, 'runtime-manifest.json'), JSON.stringify(manifest));
  const save = () => { writeFileSync(join(root, 'package.json'), JSON.stringify(pkg)); writeFileSync(join(root, 'tsconfig.base.json'), JSON.stringify(ts)); };
  save();
  return { root, reference, copied, pkg, ts, save };
}
test('accepts all 13 copied exact archives and no source aliases', t => {
  const f = fixture(t);
  assert.equal(verifyArchiveScaffold(f.root, f.reference), 13);
});
test('rejects surviving runtime source directories and dangling links', t => {
  const f = fixture(t), source = join(f.root, 'packages/core');
  mkdirSync(source); assert.throws(() => verifyArchiveScaffold(f.root, f.reference), /source remains/);
  rmSync(source, { recursive: true }); symlinkSync(join(f.root, 'missing'), source);
  assert.throws(() => verifyArchiveScaffold(f.root, f.reference), /source remains/);
});
test('rejects exact and wildcard runtime source aliases', t => {
  const f = fixture(t);
  for (const key of ['@openadminjs/core', '@openadminjs/core/*', '@openadminjs/*']) {
    f.ts.compilerOptions.paths = { [key]: ['packages/core/src/index.ts'] }; f.save();
    assert.throws(() => verifyArchiveScaffold(f.root, f.reference), /alias remains/);
  }
});
test('rejects registry fallback or mismatched version', t => {
  const f = fixture(t);
  f.pkg.pnpm.overrides['@openadminjs/core'] = '0.2.0-rc.2'; f.save();
  assert.throws(() => verifyArchiveScaffold(f.root, f.reference), /override mismatch/);
  f.pkg.pnpm.overrides['@openadminjs/core'] = 'file:./.openadminjs-runtime/core.tgz';
  f.pkg.dependencies['@openadminjs/core'] = '^0.2.0-rc.2'; f.save();
  assert.throws(() => verifyArchiveScaffold(f.root, f.reference), /dependency mismatch/);
});
test('rejects missing, modified, linked and extra copied tarballs', t => {
  const f = fixture(t), path = join(f.copied, 'core.tgz');
  rmSync(path); assert.throws(() => verifyArchiveScaffold(f.root, f.reference));
  writeFileSync(path, 'changed'); assert.throws(() => verifyArchiveScaffold(f.root, f.reference), /checksum mismatch/);
  rmSync(path); symlinkSync(join(f.copied, 'resource.tgz'), path);
  assert.throws(() => verifyArchiveScaffold(f.root, f.reference), /Invalid copied archive/);
  rmSync(path); writeFileSync(join(f.copied, 'extra.tgz'), 'extra');
  assert.throws(() => verifyArchiveScaffold(f.root, f.reference));
});
