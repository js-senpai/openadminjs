import test from 'node:test';
import assert from 'node:assert/strict';
import { runtimeNames } from '../runtime-inventory.mjs';
import { verifyNpmScaffoldLock, verifyYarnScaffoldLock, cleanManagerAudit } from './registry-manager-lock.mjs';

function fixture() {
  const packages = ['openadminjs', ...runtimeNames.map(n => '@openadminjs/' + n)].map((name,i) => ({name,version:i?'0.2.0-rc.3':'0.3.0-rc.3',expectedIntegrity:'sha512-'+Buffer.alloc(64,i).toString('base64')}));
  const npm = {lockfileVersion:3,packages:{'':{dependencies:{}}}};
  const yarn = {type:'success',object:{}};
  for (const p of packages.slice(1)) {
    const item={version:p.version,integrity:p.expectedIntegrity,resolved:'https://registry.npmjs.org/'+p.name+'/-/'+p.name.split('/')[1]+'-'+p.version+'.tgz'};
    npm.packages[''].dependencies[p.name]=p.version;
    npm.packages['node_modules/'+p.name]={...item};
    yarn.object[p.name+'@'+p.version]={...item};
  }
  return {packages,npm,yarn,first:packages[1]};
}
test('accepts complete exact runtime locks and legitimate npm workspace links',()=>{
  const f=fixture(); f.npm.packages['node_modules/@openadminjs/api']={resolved:'apps/api',link:true};
  verifyNpmScaffoldLock(f.npm,f.packages);
  verifyYarnScaffoldLock(f.yarn,f.packages);
});
test('rejects missing, nested mismatch, alias, local or foreign runtime resolutions',()=>{
  for (const mutate of [
    f=>delete f.npm.packages['node_modules/'+f.first.name],
    f=>f.npm.packages['apps/api/node_modules/'+f.first.name]={...f.npm.packages['node_modules/'+f.first.name],version:'0.0.0'},
    f=>f.npm.packages['node_modules/alias']={name:f.first.name},
    f=>f.npm.packages['node_modules/'+f.first.name].link=true,
    f=>f.npm.packages['node_modules/'+f.first.name].resolved='https://evil.test/x',
    f=>f.npm.packages[''].dependencies[f.first.name]='*'
  ]) {const f=fixture();mutate(f);assert.throws(()=>verifyNpmScaffoldLock(f.npm,f.packages),/runtime|Runtime/i);}
  for (const mutate of [
    f=>delete f.yarn.object[f.first.name+'@'+f.first.version],
    f=>f.yarn.object[f.first.name+'@*']={...f.yarn.object[f.first.name+'@'+f.first.version],integrity:'bad'},
    f=>f.yarn.object['alias@npm:'+f.first.name+'@'+f.first.version]={},
    f=>f.yarn.object[f.first.name+'@'+f.first.version].resolved='file:local.tgz',
    f=>f.yarn.type='merge'
  ]) {const f=fixture();mutate(f);assert.throws(()=>verifyYarnScaffoldLock(f.yarn,f.packages),/runtime|Runtime|Yarn/i);}
});
test('requires successful complete zero-finding audit, never treats missing data as clean',()=>{
  const vulnerabilities={info:0,low:0,moderate:0,high:0,critical:0};
  const npm=JSON.stringify({auditReportVersion:2,vulnerabilities:{},metadata:{vulnerabilities:{...vulnerabilities,total:0}}});
  const yarn=JSON.stringify({type:'auditSummary',data:{vulnerabilities}});
  for(const [manager,output] of [['npm',npm],['yarn',yarn]]) {
    assert.equal(cleanManagerAudit(manager,output,0),true);
    assert.equal(cleanManagerAudit(manager,output,1),false);
    assert.equal(cleanManagerAudit(manager,'{}',0),false);
  }
  assert.equal(cleanManagerAudit('yarn',yarn+'\n'+JSON.stringify({type:'auditAdvisory'}),0),false);
  assert.equal(cleanManagerAudit('yarn',yarn+'\n'+yarn,0),false);
});
