import test from 'node:test';
import assert from 'node:assert/strict';
import { verifyPublicScaffoldLock } from './public-scaffold-lock.mjs';
const names = ['resource','core','auth','permissions','plugin-sdk','storage','queue','notifications','mail','payments','nest','admin-client','prisma'];
function fixture() {
  const packages = names.map(name => ({name:'@openadminjs/'+name,version:'0.2.0-rc.3',expectedIntegrity:'sha512-'+Buffer.alloc(64).toString('base64')}));
  const lock = {lockfileVersion:'9.0',importers:{'.':{dependencies:{}}},packages:{},snapshots:{}};
  for (const p of packages) {
    const key=p.name+'@'+p.version;
    lock.importers['.'].dependencies[p.name]={specifier:p.version,version:p.version};
    lock.packages[key]={resolution:{integrity:p.expectedIntegrity}};
    lock.snapshots[key]={};
  }
  return {lock,packages};
}
test('accept exact registry lock with peer suffixes',()=>{
  const {lock,packages}=fixture();
  lock.importers['.'].dependencies['@openadminjs/nest'].version+='(reflect-metadata@0.2.2)';
  lock.snapshots['@openadminjs/nest@0.2.0-rc.3(reflect-metadata@0.2.2)']={};
  assert.equal(verifyPublicScaffoldLock(lock,packages),13);
});
test('reject missing, drifted, local, or unverified runtime resolutions',()=>{
  const key='@openadminjs/core@0.2.0-rc.3';
  for(const mutate of [
    (l,p)=>p.pop(), l=>delete l.packages[key], l=>l.packages[key].resolution.integrity='bad',
    l=>l.packages[key].resolution.tarball='https://example.test/core.tgz',
    l=>l.importers['.'].dependencies['@openadminjs/core'].version='link:packages/core',
    l=>l.importers['.'].dependencies['@openadminjs/core'].specifier='^0.2.0-rc.3',
    l=>l.packages['@openadminjs/core@0.1.0']={},
    l=>l.snapshots[key].dependencies={'@openadminjs/resource':'0.1.0'},
    l=>l.snapshots['@openadminjs/core@0.1.0']={}
  ]) { const {lock,packages}=fixture(); mutate(lock,packages); assert.throws(()=>verifyPublicScaffoldLock(lock,packages)); }
});
test('reject missing runtime snapshot and extra package resolution with peer suffix',()=>{
  const key='@openadminjs/core@0.2.0-rc.3';
  for(const mutate of [
    l=>delete l.snapshots[key],
    l=>l.importers['.'].dependencies['@openadminjs/core'].version+='(missing@1.0.0)',
    l=>l.packages[key+'(extra@1.0.0)']={resolution:{integrity:'bad'}}
  ]) { const {lock,packages}=fixture(); mutate(lock); assert.throws(()=>verifyPublicScaffoldLock(lock,packages)); }
});
