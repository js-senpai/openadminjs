import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { lstatSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { readRuntimePackages, runtimeVersions } from '../runtime-inventory.mjs';
import { verifyRuntimeArtifacts } from './runtime-artifacts.mjs';
import { verifyCliArchive } from './archive-secrets.mjs';
import { lookupRegistryIntegrity } from './registry-integrity.mjs';

const VERSION = /^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)(?:-[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/;
function digest(bytes, algorithm, encoding) {
  return createHash(algorithm).update(bytes).digest(encoding);
}

// Use private, immutable local artifact directories; do not scan a live build directory.
export function verifiedCandidateEntries(root, cliDirectory, runtimeDirectory) {
  const versions = runtimeVersions(readRuntimePackages(root));
  const { manifest, files } = verifyRuntimeArtifacts(runtimeDirectory);
  const entries = Object.entries(versions).map(([name, version]) => {
    if (manifest[name]?.version !== version || !files.has(name)) throw Error('Candidate runtime version mismatch: ' + name);
    return { name, version, sha256: manifest[name].sha256, integrity: files.get(name).integrity };
  });
  const cli = JSON.parse(readFileSync(join(root, 'packages/cli/package.json'), 'utf8'));
  if (cli?.name !== 'openadminjs' || typeof cli.version !== 'string' || !VERSION.test(cli.version)) throw Error('Invalid tracked CLI identity');
  verifyCliArchive(cliDirectory);
  const archive = resolve(cliDirectory, 'openadminjs-' + cli.version + '.tgz');
  const stat = lstatSync(archive);
  if (!stat.isFile() || stat.size > 128 * 1024 * 1024) throw Error('Invalid CLI artifact');
  const bytes = readFileSync(archive);
  const embedded = JSON.parse(execFileSync('tar', ['--extract', '--to-stdout', '--gzip', '--file', archive, 'package/package.json'], { encoding: 'utf8', maxBuffer: 1024 * 1024, timeout: 30000, stdio: ['ignore', 'pipe', 'pipe'] }));
  if (embedded?.name !== cli.name || embedded.version !== cli.version) throw Error('Candidate CLI metadata mismatch');
  let bundledVersions;
  try {
    bundledVersions = JSON.parse(execFileSync('tar', ['--extract', '--to-stdout', '--gzip', '--file', archive, 'package/template/runtime-versions.json'], { encoding: 'utf8', maxBuffer: 1024 * 1024, timeout: 30000, stdio: ['ignore', 'pipe', 'pipe'] }));
  } catch {
    throw Error('Missing or invalid CLI runtime version inventory');
  }
  if (!bundledVersions || typeof bundledVersions !== 'object' || Array.isArray(bundledVersions) ||
      Object.keys(bundledVersions).length !== Object.keys(versions).length ||
      !Object.entries(versions).every(([name, version]) => Object.hasOwn(bundledVersions, name) && bundledVersions[name] === version)) {
    throw Error('CLI runtime version inventory mismatch');
  }
  for (const [name, version] of Object.entries(versions)) {
    const member = 'package/template/packages/' + name.slice('@openadminjs/'.length) + '/package.json';
    let source;
    try {
      source = JSON.parse(execFileSync('tar', ['--extract', '--to-stdout', '--gzip', '--file', archive, member], { encoding: 'utf8', maxBuffer: 1024 * 1024, timeout: 30000, stdio: ['ignore', 'pipe', 'pipe'] }));
    } catch {
      throw Error('Missing or invalid CLI bundled source identity: ' + name);
    }
    if (source?.name !== name || source.version !== version) throw Error('CLI bundled source identity mismatch: ' + name);
  }
  entries.push({ name: cli.name, version: cli.version, sha256: digest(bytes, 'sha256', 'hex'), integrity: 'sha512-' + digest(bytes, 'sha512', 'base64') });
  return entries;
}

export async function inspectCandidateRegistry(root, cliDirectory, runtimeDirectory, lookup = lookupRegistryIntegrity) {
  const entries = verifiedCandidateEntries(root, cliDirectory, runtimeDirectory);
  const packages = [];
  for (const entry of entries) {
    const result = await lookup(entry);
    const status = ['match', 'mismatch', 'missing', 'unknown'].includes(result) ? result : 'unknown';
    packages.push({ ...entry, status });
  }
  return { scope: 'candidate-read-only', registryReady: packages.every(p => p.status === 'match'), packages };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const [root, cli, runtime] = process.argv.slice(2);
    if (!root || !cli || !runtime || process.argv.length !== 5) throw Error('Expected repository root, CLI archive directory and runtime archive directory');
    const report = await inspectCandidateRegistry(root, cli, runtime);
    console.log(JSON.stringify(report, null, 2));
    if (!report.registryReady) process.exitCode = 1;
  } catch {
    console.error('Candidate archive preflight failed; inspect local inputs privately.');
    process.exitCode = 1;
  }
}
