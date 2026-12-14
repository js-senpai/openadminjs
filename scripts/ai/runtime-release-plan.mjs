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

// Re-check immediately before each irreversible operation, then observe the
// exact bytes in the public registry before moving to a dependent package.
// Retry reads only on missing: never retry a write or ignore an ambiguous result.
// npm may acknowledge a write before public version metadata becomes visible.
// At most ten reads with 179 seconds of scheduled backoff; network timeouts
// remain bounded by lookupRegistryIntegrity. Never retry the publish operation.
const OBSERVATION_DELAYS_MS = Object.freeze([2000, 4000, 8000, 15000, 30000, 30000, 30000, 30000, 30000]);

export async function executeRuntimePublication(manifest, files, requested, tag, {
  lookup, publish, wait = ms => new Promise(resolve => setTimeout(resolve, ms)),
  onVerified = () => {}, onExisting = () => {}, onPending = () => {},
}) {
  const plan = await planRuntimePublication(manifest, files, requested, tag, lookup);
  const entryFor = name => ({ name, version: manifest[name].version, integrity: files.get(name).integrity });
  for (const name of plan.existing) onExisting(name);
  for (const name of plan.publish) {
    const entry = entryFor(name);
    // Includes all transitive internal dependencies, including those skipped
    // because their archives were already public during the initial preflight.
    const checked = new Set();
    async function requireDependencies(current) {
      for (const dep of Object.keys(manifest[current].dependencies)) {
        if (!dep.startsWith('@openadminjs/') || checked.has(dep)) continue;
        checked.add(dep);
        await requireDependencies(dep);
        if (await lookup(entryFor(dep)) !== 'match') throw Error('Registry dependency no longer verified: ' + dep);
      }
    }
    await requireDependencies(name);
    const status = await lookup(entry);
    if (status === 'match') { onExisting(name); continue; }
    if (status !== 'missing') throw Error('Registry version no longer verified: ' + name);
    await publish(name, files.get(name).path, tag);
    for (let attempt = 0; attempt <= OBSERVATION_DELAYS_MS.length; attempt++) {
      const observed = await lookup(entry);
      if (observed === 'match') { onVerified(name); break; }
      if (observed !== 'missing' || attempt === OBSERVATION_DELAYS_MS.length) throw Error('Published archive not verified: ' + name + '; stop and investigate, do not republish');
      const delay = OBSERVATION_DELAYS_MS[attempt];
      onPending(name, delay, attempt + 1);
      await wait(delay);
    }
  }
}
