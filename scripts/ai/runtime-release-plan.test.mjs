import assert from 'node:assert/strict';
import { test } from 'node:test';
import { planRuntimePublication, executeRuntimePublication } from './runtime-release-plan.mjs';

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

test('publication observes dependencies in registry before starting dependents', async () => {
  const f = fixture(), state = new Map([[B, 'match']]), writes = [], verified = [];
  let readsAfterWrite = 0, waits = 0;
  await executeRuntimePublication(f.manifest, f.files, [A, C], 'next', {
    lookup: async ({name}) => {
      if (name === C && writes.includes(C) && readsAfterWrite++ === 0) return 'missing';
      return state.get(name) ?? 'missing';
    },
    publish: async name => { writes.push(name); state.set(name, 'match'); },
    wait: async () => { waits++; },
    onVerified: name => verified.push(name),
  });
  assert.deepEqual(writes, [C, A]);
  assert.deepEqual(verified, [C, A]);
  assert.equal(waits, 1);
});
test('never publishes a dependent when the prior write is not verified', async () => {
  for (const observed of ['missing','mismatch','unknown']) {
    const f = fixture(), writes = []; let waits = 0;
    await assert.rejects(executeRuntimePublication(f.manifest, f.files, [A,C], 'next', {
      lookup: async ({name}) => name === B ? 'match' : name === C && writes.includes(C) ? observed : 'missing',
      publish: async name => { writes.push(name); },
      wait: async () => { waits++; },
    }), /Published archive not verified/);
    assert.deepEqual(writes, [C]);
    assert.equal(waits, observed === 'missing' ? 9 : 0);
  }
});
test('rechecks immutable version immediately before publish and skips a matching race', async () => {
  for (const status of ['match','mismatch','unknown']) {
    const f = fixture(); let calls = 0; const writes = [], existing = [];
    const operation = executeRuntimePublication(f.manifest, f.files, [C], 'next', {
      lookup: async () => calls++ === 0 ? 'missing' : status,
      publish: async name => { writes.push(name); }, onExisting: name => existing.push(name),
    });
    if (status === 'match') { await operation; assert.deepEqual(existing, [C]); }
    else await assert.rejects(operation, /Registry version no longer verified/);
    assert.deepEqual(writes, []);
  }
});
test('blocks if an already public transitive dependency changes after preflight', async () => {
  const f = fixture(); let cReads = 0; const writes = [];
  await assert.rejects(executeRuntimePublication(f.manifest, f.files, [A], 'next', {
    lookup: async ({name}) => name === A ? 'missing' : name === B ? 'match' : cReads++ === 0 ? 'match' : 'unknown',
    publish: async name => { writes.push(name); },
  }), /Registry dependency no longer verified/);
  assert.deepEqual(writes, []);
});
test('does not retry an unsuccessful publication or attempt another package', async () => {
  const f = fixture(), writes = [];
  await assert.rejects(executeRuntimePublication(f.manifest, f.files, [A,C], 'next', {
    lookup: async ({name}) => name === B ? 'match' : 'missing',
    publish: async name => { writes.push(name); throw Error('publish failed'); },
  }), /publish failed/);
  assert.deepEqual(writes, [C]);
});

test('acknowledged publication tolerates delayed public metadata without a second write', async () => {
  const f=fixture(),writes=[],delays=[],pending=[],verified=[];
  let reads=0;
  await executeRuntimePublication(f.manifest,f.files,[A,C],'next',{
    lookup:async ({name})=>name===B?'match':name===C?(writes.includes(C)&&++reads>=7?'match':'missing'):writes.includes(A)?'match':'missing',
    publish:async name=>{writes.push(name);},
    wait:async ms=>{delays.push(ms);},
    onPending:(name,ms,attempt)=>pending.push([name,ms,attempt]),
    onVerified:name=>verified.push(name),
  });
  assert.deepEqual(writes,[C,A]);
  assert.deepEqual(verified,[C,A]);
  assert.deepEqual(delays,[2000,4000,8000,15000,30000,30000]);
  assert.deepEqual(pending,delays.map((ms,i)=>[C,ms,i+1]));
});
test('post-write observation has bounded backoff and stops without another write',async()=>{
  const f=fixture(),writes=[],delays=[];
  let reads=0;
  await assert.rejects(executeRuntimePublication(f.manifest,f.files,[C],'next',{
    lookup:async()=>{if(writes.length)reads++;return 'missing';},
    publish:async name=>{writes.push(name);},
    wait:async ms=>{delays.push(ms);},
  }),/Published archive not verified/);
  assert.deepEqual(writes,[C]);
  assert.equal(reads,10);
  assert.deepEqual(delays,[2000,4000,8000,15000,30000,30000,30000,30000,30000]);
  assert.equal(delays.reduce((a,b)=>a+b,0),179000);
});
test('later ambiguous or mismatched metadata still stops immediately',async()=>{
  for(const bad of ['mismatch','unknown']){
    const f=fixture(),writes=[],delays=[];let reads=0;
    await assert.rejects(executeRuntimePublication(f.manifest,f.files,[C],'next',{
      lookup:async()=>writes.length&&++reads===3?bad:'missing',
      publish:async name=>{writes.push(name);},
      wait:async ms=>{delays.push(ms);},
    }),/Published archive not verified/);
    assert.deepEqual(writes,[C]);
    assert.deepEqual(delays,[2000,4000]);
  }
});
