import { runtimeNames } from '../runtime-inventory.mjs';
import { summarizeNpmAudit } from './consumer-audit.mjs';

const record = v => v && typeof v === 'object' && !Array.isArray(v);
function inventory(packages) {
  const expected = new Map(packages.filter(p => p.name !== 'openadminjs').map(p => [p.name, p]));
  if (packages.length !== 14 || expected.size !== 13 || runtimeNames.some(n => !expected.has('@openadminjs/' + n))) throw Error('Invalid runtime inventory');
  return expected;
}
function verifyEntry(name, item, expected, yarn = false) {
  const p = expected.get(name);
  const canonical = 'https://registry.npmjs.org/' + name + '/-/' + name.split('/')[1] + '-' + p.version + '.tgz';
  const url = typeof item?.resolved === 'string' ? item.resolved.replace(/%40/gi, '@').replace(/%2f/gi, '/') : '';
  // Yarn Classic may use its public registry mirror and append a SHA-1 fragment.
  const normalized = yarn ? url.replace(/^https:\/\/registry\.yarnpkg\.com\//, 'https://registry.npmjs.org/').replace(/#[a-f0-9]{40}$/i, '') : url;
  if (item?.version !== p.version || item.integrity !== p.expectedIntegrity || normalized !== canonical || item.link) throw Error('Runtime lock mismatch: ' + name);
}
function checkReferences(item, expected) {
  for (const section of ['dependencies', 'devDependencies', 'optionalDependencies']) {
    for (const [key, value] of Object.entries(item?.[section] ?? {})) {
      if (expected.has(key) && value !== expected.get(key).version) throw Error('Runtime dependency pin mismatch: ' + key);
      if (typeof value === 'string' && [...expected.keys()].some(n => value.startsWith('npm:' + n + '@'))) throw Error('Runtime dependency alias: ' + key);
    }
  }
}
export function verifyNpmScaffoldLock(lock, packages) {
  const expected = inventory(packages);
  if (![2, 3].includes(lock?.lockfileVersion) || !record(lock.packages) || !record(lock.packages[''])) throw Error('Invalid npm scaffold lock');
  for (const [name, p] of expected) {
    if (lock.packages[''].dependencies?.[name] !== p.version) throw Error('Missing npm root runtime pin: ' + name);
    verifyEntry(name, lock.packages['node_modules/' + name], expected);
  }
  for (const [path, item] of Object.entries(lock.packages)) {
    if (!record(item)) throw Error('Invalid npm lock entry');
    const match = [...expected.keys()].find(n => path === 'node_modules/' + n || path.endsWith('/node_modules/' + n));
    if (match) verifyEntry(match, item, expected);
    if (expected.has(item.name) && item.name !== match) throw Error('Runtime lock alias: ' + path);
    checkReferences(item, expected);
  }
}
export function verifyYarnScaffoldLock(lock, packages) {
  const expected = inventory(packages);
  if (lock?.type !== 'success' || !record(lock.object)) throw Error('Invalid Yarn scaffold lock');
  for (const [name, p] of expected) verifyEntry(name, lock.object[name + '@' + p.version], expected, true);
  for (const [selector, item] of Object.entries(lock.object)) {
    if (!record(item)) throw Error('Invalid Yarn lock entry');
    const match = [...expected.keys()].find(n => selector.startsWith(n + '@'));
    if (match) verifyEntry(match, item, expected, true);
    if ([...expected.keys()].some(n => selector.includes('npm:' + n + '@'))) throw Error('Runtime lock alias: ' + selector);
    checkReferences(item, expected);
  }
}
export function cleanManagerAudit(manager, output, status) {
  if (status !== 0) return false;
  try {
    if (manager === 'npm') return summarizeNpmAudit(JSON.parse(output), status).status === 'clean';
    if (manager !== 'yarn') return false;
    const events = output.trim().split(/\r?\n/).map(line => JSON.parse(line));
    const summaries = events.filter(e => e.type === 'auditSummary');
    const counts = summaries[0]?.data?.vulnerabilities;
    return summaries.length === 1 && !events.some(e => ['error', 'auditAdvisory'].includes(e.type)) &&
      ['info','low','moderate','high','critical'].every(k => counts?.[k] === 0);
  } catch { return false; }
}
