import test from 'node:test';
import assert from 'node:assert/strict';
import { currentConsumerPlan } from './current-registry-consumer.mjs';
import { runtimeNames } from '../runtime-inventory.mjs';
const fixture = () => ({ registryReady: true, packages: ['openadminjs', ...runtimeNames.map(n => '@openadminjs/' + n)].map((name, i) => ({
  name, version: i ? '0.2.0-rc.3' : '0.3.0-rc.3', status: 'match', integrity: 'sha512-' + Buffer.alloc(64, i).toString('base64')
})) });
test('current consumer plan requires all exact verified archive identities', () => {
  const report = fixture();
  const plan = currentConsumerPlan(report);
  assert.equal(plan.length, 14);
  assert.deepEqual(plan[0], { name: 'openadminjs', version: '0.3.0-rc.3', expectedIntegrity: report.packages[0].integrity });
});
test('current consumer plan fails closed for missing, mismatched, unknown or incomplete evidence', () => {
  for (const mutate of [
    r => { r.registryReady = false; },
    r => { r.packages.pop(); },
    r => { r.packages[1] = r.packages[0]; },
    r => { r.packages[0].name = 'other'; },
    r => { r.packages[0].integrity = 'invalid'; },
    ...['missing', 'mismatch', 'unknown'].map(status => r => { r.packages[0].status = status; })
  ]) {
    const report = fixture();
    mutate(report);
    assert.throws(() => currentConsumerPlan(report), /not fully verified/);
  }
});

import { assertRegistryReferenceRun } from './registry-reference-run.mjs';
import { readFileSync } from 'node:fs';
const reference = { repository: 'js-senpai/openadminjs', sha: 'a'.repeat(40), id: '123' };
const referenceRun = () => ({
  id: 123, repository: { full_name: reference.repository }, head_repository: { full_name: reference.repository },
  head_sha: reference.sha, head_branch: 'main', status: 'completed', conclusion: 'success',
  event: 'workflow_dispatch', path: '.github/workflows/publish-runtime.yml'
});
test('registry acceptance requires exact successful main reference and refuses stale, foreign or partial runs', () => {
  for (const path of ['.github/workflows/ci.yml', '.github/workflows/publish-runtime.yml', '.github/workflows/publish-cli.yml']) {
    assert.doesNotThrow(() => assertRegistryReferenceRun({ ...referenceRun(), path }, reference));
  }
  for (const patch of [
    { id: 124 }, { head_sha: 'b'.repeat(40) }, { head_branch: 'dev' }, { conclusion: 'failure' },
    { status: 'in_progress' }, { event: 'pull_request' }, { path: '.github/workflows/other.yml' },
    { repository: { full_name: 'other/repo' } }, { head_repository: { full_name: 'other/fork' } },
    { head_repository: null }
  ]) assert.throws(() => assertRegistryReferenceRun({ ...referenceRun(), ...patch }, reference), /Reference run/);
  for (const patch of [{ id: '123;false' }, { sha: 'main' }, { repository: '../other' }]) {
    assert.throws(() => assertRegistryReferenceRun(referenceRun(), { ...reference, ...patch }), /Invalid reference identity/);
  }
});
// Match command tokens, not the read-only probe's "npm published" arguments.
const registryMutation = /id-token:|contents: write|\bnpm\s+(?:publish|stage|dist-tag)\b|release_security_gate/;
test('read-only workflow guard distinguishes published consumer arguments from write commands', () => {
  for (const line of ['node scripts/ai/registry-manager-probe.mjs root cli runtime tools npm published', 'npm view openadminjs version']) {
    assert.equal(registryMutation.test(line), false, line);
  }
  for (const line of ['npm publish x.tgz', 'npm stage x.tgz', 'npm dist-tag add openadminjs latest', 'npm\tpublish x.tgz', 'id-token: write', 'contents: write', 'release_security_gate: true']) {
    assert.equal(registryMutation.test(line), true, line);
  }
});
test('current registry acceptance is manual, read-only, and checks artifacts before consumer install', () => {
  const workflow = readFileSync(new URL('../../.github/workflows/registry-acceptance.yml', import.meta.url), 'utf8');
  assert.match(workflow, /^on:\n  workflow_dispatch:/m);
  assert.match(workflow, /if: github\.ref == 'refs\/heads\/main'/);
  assert.ok(!registryMutation.test(workflow));
  assert.equal((workflow.match(/run-id: /g) || []).length, 2);
  assert.ok(workflow.indexOf('assertRegistryReferenceRun(run,') < workflow.indexOf('actions/download-artifact'));
  assert.ok(workflow.indexOf('scripts/ai/candidate-registry.mjs') < workflow.indexOf('scripts/ai/current-registry-consumer.mjs'));
  assert.ok(!workflow.includes('scripts/pack-runtime.mjs'));
});

import { verifyPnpmRegistryLock } from './registry-scaffold-lock.mjs';
function pnpmFixture() {
  const packages=currentConsumerPlan(fixture()),runtime=packages.filter(p=>p.name!=='openadminjs');
  const lock={lockfileVersion:'9.0',importers:{'.':{dependencies:{}},'apps/api':{dependencies:{}}},packages:{},snapshots:{}};
  for(const p of runtime){
    lock.importers['.'].dependencies[p.name]={specifier:p.version,version:p.version};
    lock.packages[p.name+'@'+p.version]={resolution:{integrity:p.expectedIntegrity}};
    lock.snapshots[p.name+'@'+p.version]={};
  }
  return {packages,lock,first:runtime[0],second:runtime[1]};
}
test('pnpm registry scaffold lock accepts exact public packages and peer suffixes',()=>{
  const f=pnpmFixture(),key=f.first.name+'@'+f.first.version;
  f.lock.packages[key].resolution.tarball='https://registry.npmjs.org/'+f.first.name+'/-/'+f.first.name.split('/')[1]+'-'+f.first.version+'.tgz';
  f.lock.importers['apps/api'].dependencies[f.first.name]={specifier:f.first.version,version:f.first.version+'(react@19.2.5)'};
  f.lock.snapshots[key].dependencies={[f.second.name]:f.second.version};
  assert.doesNotThrow(()=>verifyPnpmRegistryLock(f.lock,f.packages));
});
test('pnpm registry scaffold lock rejects local aliases, mismatched integrity and incomplete closure',()=>{
  for(const mutate of [
    f=>{f.lock.lockfileVersion='8.0'},
    f=>{delete f.lock.importers['.'].dependencies[f.first.name]},
    f=>{f.lock.importers['.'].dependencies[f.first.name].version='link:packages/resource'},
    f=>{f.lock.importers['apps/api'].dependencies[f.first.name]={specifier:'*',version:f.first.version}},
    f=>{f.lock.importers['apps/api'].dependencies.alias={specifier:'npm:'+f.first.name+'@'+f.first.version,version:f.first.name+'@'+f.first.version}},
    f=>{f.lock.packages[f.first.name+'@'+f.first.version].resolution.integrity='wrong'},
    f=>{f.lock.packages[f.first.name+'@'+f.first.version].resolution.directory='../local'},
    f=>{f.lock.packages[f.first.name+'@'+f.first.version].resolution.tarball='https://mirror.example/pkg.tgz'},
    f=>{f.lock.packages[f.first.name+'@'+f.first.version].resolution.tarball='file:pkg.tgz'},
    f=>{f.lock.packages[f.first.name+'@'+f.first.version].resolution.tarball='https://registry.npmjs.org.evil.example/pkg.tgz'},
    f=>{f.lock.packages[f.first.name+'@0.0.0']={resolution:{integrity:f.first.expectedIntegrity}}},
    f=>{delete f.lock.packages[f.first.name+'@'+f.first.version]},
    f=>{delete f.lock.snapshots[f.first.name+'@'+f.first.version]},
    f=>{f.lock.snapshots[f.first.name+'@0.0.0']={}},
    f=>{f.lock.snapshots[f.first.name+'@'+f.first.version].dependencies={[f.second.name]:'file:bad.tgz'}}
  ]){const f=pnpmFixture();mutate(f);assert.throws(()=>verifyPnpmRegistryLock(f.lock,f.packages),/registry scaffold/i);}
});
test('installed registry workflow verifies public lock and audits before scripts and browser',()=>{
  const source=readFileSync(new URL('./current-registry-consumer.mjs',import.meta.url),'utf8');
  assert.ok(source.indexOf('verifyLock();')<source.indexOf("scripts/ai/scaffold-audit.mjs"));
  assert.ok(source.indexOf("scripts/ai/scaffold-audit.mjs")<source.indexOf("'--ignore-scripts=false'"));
  assert.ok(source.includes("installedProviders.push({provider,packageManager:'pnpm',status:'passed'})"));
  assert.ok(source.includes("Registry scaffold lock changed during installation"));
});

import { registryProviderPlan, registryDatabase, withRegistryDatabase } from './registry-provider.mjs';
test('provider selection is explicit and always disposable',()=>{
  assert.deepEqual(registryProviderPlan('all'),['sqlite','postgresql','mysql']);
  assert.deepEqual(registryProviderPlan('none'),[]);
  for(const provider of ['sqlite','postgresql','mysql'])assert.deepEqual(registryProviderPlan(provider),[provider]);
  assert.throws(()=>registryProviderPlan('production'),/Invalid registry acceptance provider/);
  assert.equal(registryDatabase('sqlite').url,'file:./dev.db');
  for(const provider of ['postgresql','mysql']){
    const db=registryDatabase(provider);
    assert.match(db.url,/@localhost:\d+\/openadminjs/);
    assert.match(db.image,/@sha256:[a-f0-9]{64}$/);
    assert.ok(db.args.some(a=>a.startsWith('127.0.0.1:')));
  }
});
test('provider lifecycle waits for readiness, then removes only its own container',async()=>{
  const commands=[];let reads=0,waits=0,actions=0;
  const options={ci:true,runId:'123',attempt:'1',exec:async args=>{commands.push(args);return args[0]!=='exec'||++reads===2;},wait:async()=>{waits++;}};
  const result=await withRegistryDatabase('postgresql',options,async url=>{actions++;assert.match(url,/^postgresql:\/\//);return 'ok';});
  assert.equal(result,'ok');assert.equal(waits,1);assert.equal(actions,1);
  assert.deepEqual(commands.map(a=>a[0]),['run','exec','exec','rm']);
  assert.equal(commands[0][3],commands.at(-1)[2]);
});
test('provider failure cleanup and refusal paths never run application on an unready database',async()=>{
  for(const scenario of ['start','readiness','application','cleanup','outside-ci']){
    const commands=[];let actions=0,waits=0;
    const options={ci:scenario!=='outside-ci',runId:'123',attempt:'1',exec:async args=>{commands.push(args[0]);return !(scenario==='start'&&args[0]==='run'||scenario==='readiness'&&args[0]==='exec'||scenario==='cleanup'&&args[0]==='rm');},wait:async()=>{waits++;}};
    await assert.rejects(withRegistryDatabase('mysql',options,async()=>{actions++;if(scenario==='application')throw Error('application failed');}),/failed|requires CI/);
    assert.equal(actions,['application','cleanup'].includes(scenario)?1:0);
    assert.equal(waits,scenario==='readiness'?59:0);
    assert.equal(commands.includes('rm'),!['start','outside-ci'].includes(scenario));
  }
});

test('full registry acceptance exercises both published manager profiles, not source candidates', () => {
  const workflow = readFileSync(new URL('../../.github/workflows/registry-acceptance.yml', import.meta.url), 'utf8');
  const source = readFileSync(new URL('./registry-manager-probe.mjs', import.meta.url), 'utf8');
  for (const manager of ['npm','yarn']) {
    assert.ok(workflow.includes(' '+manager+' published | tee'));
    assert.ok(workflow.includes(manager+'-installed.log'));
  }
  assert.equal(workflow.split("inputs.installed_provider == 'all'").length-1,2);
  assert.equal(workflow.split("steps.consumer.outcome == 'success'").length-1,2);
  assert.ok(workflow.includes('REFERENCE_RUN_ID: ${{ inputs.reference_run_id }}'));
  assert.ok(!workflow.includes('source-candidate'));
  assert.ok(!workflow.includes('49801375326'));
  assert.ok(source.includes("Installed CLI identity mismatch"));
  assert.ok(source.includes("reference:referenceId"));
  assert.ok(source.includes("Published acceptance requires exact checked-out reference"));
  assert.ok(workflow.includes('@yarnpkg/lockfile@1.1.0'));
  assert.ok(workflow.includes('/manager-evidence/'));
});

test('full acceptance dispatch description quotes its YAML mapping delimiter', () => {
  const workflow = readFileSync(new URL('../../.github/workflows/registry-acceptance.yml', import.meta.url), 'utf8');
  const description = workflow.split('\n').find(line => line.includes('Full acceptance:'));
  assert.equal(description, '        description: "Full acceptance: pnpm all providers plus npm and Yarn SQLite; other choices are partial diagnostics"');
});
