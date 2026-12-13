import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { lstatSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { verifyTrackedRuntimeArtifacts } from './runtime-artifacts.mjs';
import { verifyCliArchive } from './archive-secrets.mjs';
import { assertCanonicalNpmRepository } from './npm-provenance.mjs';
import { lookupRegistryIntegrity } from './registry-integrity.mjs';

function digest(bytes, algorithm, encoding) {
  return createHash(algorithm).update(bytes).digest(encoding);
}

// Use private, immutable local artifact directories; do not scan a live build directory.
export function verifiedCandidateEntries(root, cliDirectory, runtimeDirectory) {
  const { cli, versions, manifest, files } = verifyTrackedRuntimeArtifacts(root, runtimeDirectory);
  const entries = Object.entries(versions).map(([name, version]) => {
    return { name, version, sha256: manifest[name].sha256, integrity: files.get(name).integrity };
  });
  verifyCliArchive(cliDirectory);
  const archive = resolve(cliDirectory, 'openadminjs-' + cli.version + '.tgz');
  const stat = lstatSync(archive);
  if (!stat.isFile() || stat.size > 128 * 1024 * 1024) throw Error('Invalid CLI artifact');
  const bytes = readFileSync(archive);
  const embedded = JSON.parse(execFileSync('tar', ['--extract', '--to-stdout', '--gzip', '--file', archive, 'package/package.json'], { encoding: 'utf8', maxBuffer: 1024 * 1024, timeout: 30000, stdio: ['ignore', 'pipe', 'pipe'] }));
  if (embedded?.name !== cli.name || embedded.version !== cli.version) throw Error('Candidate CLI metadata mismatch');
  if (embedded.engines?.node !== cli.nodeEngine) throw Error('Candidate CLI engine mismatch');
  assertCanonicalNpmRepository(embedded, 'packages/cli');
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
    if (source.engines?.node !== cli.nodeEngine) throw Error('CLI bundled source engine mismatch: ' + name);
  }
  entries.push({ name: cli.name, version: cli.version, sha256: digest(bytes, 'sha256', 'hex'), integrity: 'sha512-' + digest(bytes, 'sha512', 'base64') });
  return entries;
}

// Called only on entries verified against the complete tracked inventory.
export function cliPublicationDisposition(packages) {
  const cli = packages.find(p => p.name === 'openadminjs');
  if (!cli || packages.filter(p => p.name === 'openadminjs').length !== 1 ||
      packages.length !== 14 || new Set(packages.map(p => p.name)).size !== 14 ||
      !packages.filter(p => p.name !== 'openadminjs').every(p => p.name.startsWith('@openadminjs/') && p.status === 'match')) {
    return 'blocked';
  }
  if (cli.status === 'match') return 'already-published';
  if (cli.status === 'missing') return 'publish';
  return 'blocked';
}

export async function inspectCandidateRegistry(root, cliDirectory, runtimeDirectory, lookup = lookupRegistryIntegrity) {
  const entries = verifiedCandidateEntries(root, cliDirectory, runtimeDirectory);
  const packages = [];
  for (const entry of entries) {
    const result = await lookup(entry);
    const status = ['match', 'mismatch', 'missing', 'unknown'].includes(result) ? result : 'unknown';
    packages.push({ ...entry, status });
  }
  return {
    scope: 'candidate-read-only',
    registryReady: packages.every(p => p.status === 'match'),
    collisionCheckPassed: packages.every(p => p.status === 'match' || p.status === 'missing'),
    cliPublication: cliPublicationDisposition(packages),
    packages,
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const [root, cli, runtime, mode, ...extra] = process.argv.slice(2);
    if (!root || !cli || !runtime || extra.length || (mode !== undefined && !['--prepublication', '--cli-publication'].includes(mode))) throw Error('Expected repository root, CLI archive directory, runtime archive directory and optional --prepublication or --cli-publication');
    const report = await inspectCandidateRegistry(root, cli, runtime);
    console.log(JSON.stringify(report, null, 2));
    // Missing versions are expected before publication, but never imply registry readiness.
    const passed = mode === '--cli-publication' ? report.cliPublication !== 'blocked'
      : mode === '--prepublication' ? report.collisionCheckPassed : report.registryReady;
    if (!passed) process.exitCode = 1;
  } catch {
    console.error('Candidate archive preflight failed; inspect local inputs privately.');
    process.exitCode = 1;
  }
}
