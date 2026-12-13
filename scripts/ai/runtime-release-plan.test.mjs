import assert from 'node:assert/strict';
import { test } from 'node:test';
import { planRuntimePublication } from './runtime-release-plan.mjs';

const A = '@openadminjs/core', B = '@openadminjs/resource', C = '@openadminjs/prisma';
const version = '0.2.0-rc.2';
function fixture() {
  const manifest = {
    [A]: { version, dependencies: { [B]: version } },
    [B]: { version, dependencies: { [C]: version } },
    [C]: { version, dependencies: {} },
  };
  const files = new Map(Object.keys(manifest).map((name, i) => [name, { integrity: 'sha512-' + Buffer.alloc(64, i).toString('base64') }]));
  return { manifest, files };
}
function run(f, selected, statuses, tag = 'next') {
  return planRuntimePublication(f.manifest, f.files, selected, tag, async entry => {
    assert.equal(entry.version, f.manifest[entry.name].version);
    assert.equal(entry.integrity, f.files.get(entry.name).integrity);
    return statuses[entry.name] ?? 'unknown';
  });
}
test('orders missing selected dependencies before dependents and skips identical versions', async () => {
  const f = fixture();
  assert.deepEqual(await run(f, [A, C, B], { [A]: 'missing', [B]: 'match', [C]: 'missing' }), { publish: [C, A], existing: [B] });
});
test('rejects absent, different or unknown unselected transitive dependencies', async () => {
  for (const status of ['missing', 'mismatch', 'unknown']) {
    await assert.rejects(run(fixture(), [A], { [A]: 'missing', [B]: 'match', [C]: status }), /Registry dependency not verified/);
  }
});
test('rejects immutable collision or unknown selected metadata', async () => {
  for (const status of ['mismatch', 'unknown', undefined]) {
    await assert.rejects(run(fixture(), [A], { [A]: status, [B]: 'match', [C]: 'match' }), /Registry selected version not verified/);
  }
});
test('allows selected dependency behind an already published intermediate dependency', async () => {
  assert.deepEqual(await run(fixture(), [A, C], { [A]: 'missing', [B]: 'match', [C]: 'missing' }), { publish: [C, A], existing: [] });
});
test('rejects version drift, unknown dependency and cycles before lookup', async () => {
  for (const mutate of [f => { f.manifest[A].dependencies[B] = '^' + version; }, f => { f.manifest[B].dependencies['@openadminjs/other'] = version; }, f => { f.manifest[C].dependencies[A] = version; }]) {
    const f = fixture(); mutate(f); let calls = 0;
    await assert.rejects(planRuntimePublication(f.manifest, f.files, [A], 'next', async () => { calls++; return 'match'; }));
    assert.equal(calls, 0);
  }
});
test('rejects invalid selection and prerelease latest before lookup', async () => {
  const f = fixture();
  for (const [selected, tag] of [[[], 'next'], [['unknown'], 'next'], [[A], 'latest'], [[A], 'invalid']]) {
    let calls = 0;
    await assert.rejects(planRuntimePublication(f.manifest, f.files, selected, tag, async () => { calls++; return 'match'; }));
    assert.equal(calls, 0);
  }
});
test('checks each dependency once and never schedules an unselected package', async () => {
  const f = fixture(); f.manifest[A].dependencies[C] = version;
  const calls = [];
  assert.deepEqual(await planRuntimePublication(f.manifest, f.files, [A, A], 'next', async ({ name }) => { calls.push(name); return name === A ? 'missing' : 'match'; }), { publish: [A], existing: [] });
  assert.deepEqual(calls, [C, B, A]);
});
