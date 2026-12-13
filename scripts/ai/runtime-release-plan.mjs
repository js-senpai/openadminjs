// Pure release planning over a previously verified local archive set.
// The caller must obtain independent authorization before publishing anything.
export async function planRuntimePublication(manifest, files, requested, tag, lookup) {
  const selected = new Set(requested);
  if (!selected.size || !['next', 'latest'].includes(tag)) throw Error('Invalid release selection or tag');
  for (const name of selected) {
    if (!Object.hasOwn(manifest, name)) throw Error('Unknown package selection');
    if (tag === 'latest' && manifest[name].version.includes('-')) throw Error('Prerelease cannot use latest');
  }
  const done = new Set(), visiting = new Set(), order = [];
  function visit(name) {
    if (done.has(name)) return;
    if (visiting.has(name)) throw Error('Circular runtime dependencies');
    const entry = manifest[name];
    if (!Object.hasOwn(manifest, name) || !files.has(name)) throw Error('Unknown runtime dependency: ' + name);
    visiting.add(name);
    for (const [dep, version] of Object.entries(entry.dependencies)) {
      if (!dep.startsWith('@openadminjs/')) continue;
      if (!Object.hasOwn(manifest, dep) || manifest[dep].version !== version) throw Error('Incompatible runtime dependency: ' + dep);
      visit(dep);
    }
    visiting.delete(name); done.add(name); order.push(name);
  }
  for (const name of selected) visit(name);
  const publish = [], existing = [];
  for (const name of order) {
    const status = await lookup({ name, version: manifest[name].version, integrity: files.get(name).integrity });
    if (!selected.has(name)) {
      if (status !== 'match') throw Error('Registry dependency not verified: ' + name);
    } else if (status === 'match') existing.push(name);
    else if (status === 'missing') publish.push(name);
    else throw Error('Registry selected version not verified: ' + name);
  }
  return { publish, existing };
}
