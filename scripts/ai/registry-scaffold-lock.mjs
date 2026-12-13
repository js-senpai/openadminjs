// Validate every known runtime identity and integrity in a pnpm v9 scaffold lock.
export function verifyPnpmRegistryLock(lock, packages) {
  const expected = new Map(packages.filter(p => p.name !== 'openadminjs').map(p => [p.name,p]));
  const object = v => v && typeof v === 'object' && !Array.isArray(v);
  if (String(lock?.lockfileVersion) !== '9.0' || !object(lock.importers) || !object(lock.importers['.']) ||
      !object(lock.packages) || !object(lock.snapshots) || expected.size !== 13 || packages.length !== 14) {
    throw Error('Invalid registry scaffold lock inventory');
  }
  const matches = (v,version) => typeof v === 'string' && (v===version || (v.startsWith(version+'(') && v.endsWith(')')));
  const seenPackages=new Set(), seenSnapshots=new Set();
  for (const [name,entry] of expected) {
    const root=lock.importers['.'].dependencies?.[name];
    if (root?.specifier !== entry.version || !matches(root.version,entry.version)) throw Error('Registry scaffold root pin mismatch: '+name);
  }
  function checkReferences(deps) {
    if (deps===undefined) return;
    if (!object(deps)) throw Error('Invalid registry scaffold dependency map');
    for (const [name,record] of Object.entries(deps)) {
      const value=typeof record==='string'?record:record?.version, entry=expected.get(name);
      if (entry && (!matches(value,entry.version) || (typeof record==='object' && record.specifier!==entry.version))) throw Error('Registry scaffold dependency reference mismatch: '+name);
      if (!entry && typeof value==='string' && [...expected.keys()].some(k=>value.startsWith(k+'@')||value.startsWith('npm:'+k+'@'))) throw Error('Registry scaffold runtime alias: '+name);
    }
  }
  for (const importer of Object.values(lock.importers)) {
    if (!object(importer)) throw Error('Invalid registry scaffold importer');
    for (const section of ['dependencies','devDependencies','optionalDependencies']) checkReferences(importer[section]);
  }
  for (const [key,item] of Object.entries(lock.packages)) for (const [name,entry] of expected) {
    if (!key.startsWith(name+'@')) continue;
    const resolution=item?.resolution;
    if (key!==name+'@'+entry.version || resolution?.integrity!==entry.expectedIntegrity ||
        resolution.directory!==undefined || resolution.type!==undefined || resolution.repo!==undefined || resolution.commit!==undefined) throw Error('Registry scaffold package mismatch: '+name);
    if (resolution.tarball!==undefined) {
      const canonical='https://registry.npmjs.org/'+name+'/-/'+name.split('/')[1]+'-'+entry.version+'.tgz';
      // A registry can percent-encode the scope separator. No other origin or URL components are accepted.
      const raw=resolution.tarball;
      if (typeof raw!=='string' || raw.replace(/%40/gi,'@').replace(/%2f/gi,'/')!==canonical) throw Error('Non-registry scaffold tarball: '+name);
    }
    seenPackages.add(name);
  }
  for (const [key,item] of Object.entries(lock.snapshots)) {
    if (!object(item)) throw Error('Invalid registry scaffold snapshot');
    for (const [name,entry] of expected) {
      if (!key.startsWith(name+'@')) continue;
      if (!matches(key.slice(name.length+1),entry.version)) throw Error('Registry scaffold snapshot mismatch: '+name);
      seenSnapshots.add(name);
    }
    for (const section of ['dependencies','optionalDependencies']) checkReferences(item[section]);
  }
  if (seenPackages.size!==expected.size || seenSnapshots.size!==expected.size) throw Error('Incomplete registry scaffold runtime closure');
}
