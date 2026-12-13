// Validate pnpm v9 lock data for an already verified public runtime inventory.
export function verifyPublicScaffoldLock(lock, packages) {
  const runtimes = packages.filter(p => p.name.startsWith('@openadminjs/'));
  const expected = new Map(runtimes.map(p => [p.name, p]));
  if (expected.size !== 13 || runtimes.length !== 13 || String(lock?.lockfileVersion) !== '9.0' ||
      !lock.importers?.['.'] || !lock.packages || !lock.snapshots) throw Error('Incomplete public scaffold lock');
  const root = lock.importers['.'].dependencies ?? {};
  const matches = (value, version) => typeof value === 'string' && (value === version || (value.startsWith(version + '(') && value.endsWith(')')));
  const verifiedReference = (p, value) => matches(value, p.version) && Object.hasOwn(lock.snapshots, p.name + '@' + value);
  for (const [name, p] of expected) {
    const direct = root[name];
    if (direct?.specifier !== p.version || !verifiedReference(p, direct.version)) throw Error('Runtime root lock mismatch: ' + name);
    if (!/^sha512-[A-Za-z0-9+/]{86}==$/.test(p.expectedIntegrity)) throw Error('Invalid reference integrity: ' + name);
    const key = name + '@' + p.version;
    const entry = lock.packages[key];
    if (entry?.resolution?.integrity !== p.expectedIntegrity || entry.resolution.tarball || entry.resolution.directory || entry.resolution.type) throw Error('Runtime archive lock mismatch: ' + name);
  }
  for (const section of [lock.packages, lock.snapshots]) {
    for (const [key] of Object.entries(section)) {
      for (const [name, p] of expected) if (key.startsWith(name + '@') && (section === lock.packages ? key !== name + '@' + p.version : !matches(key.slice(name.length + 1), p.version))) throw Error('Unexpected runtime lock version: ' + name);
    }
  }
  for (const entry of [...Object.values(lock.importers), ...Object.values(lock.snapshots)]) {
    for (const field of ['dependencies', 'devDependencies', 'optionalDependencies']) {
      for (const [name, value] of Object.entries(entry[field] ?? {})) {
        const p = expected.get(name);
        if (p && !verifiedReference(p, typeof value === 'string' ? value : value?.version)) throw Error('Unexpected runtime lock reference: ' + name);
      }
    }
  }
  return expected.size;
}
