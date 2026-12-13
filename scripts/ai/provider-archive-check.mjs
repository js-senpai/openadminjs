import { createHash } from 'node:crypto';
import { lstatSync, readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { verifyRuntimeArtifacts } from './runtime-artifacts.mjs';

function present(path) {
  try { lstatSync(path); return true; }
  catch (error) { if (error.code === 'ENOENT') return false; throw error; }
}

// Private disposable scaffold only; verify before the first dependency install.
export function verifyArchiveScaffold(root, reference) {
  const { manifest } = verifyRuntimeArtifacts(reference);
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  const ts = JSON.parse(readFileSync(join(root, 'tsconfig.base.json'), 'utf8'));
  const dir = join(root, '.openadminjs-runtime');
  if (!lstatSync(dir).isDirectory()) throw Error('Invalid copied archive directory');
  const names = Object.keys(manifest);
  const expected = new Set(names.map(name => name.slice('@openadminjs/'.length) + '.tgz'));
  const actual = readdirSync(dir);
  if (actual.length !== expected.size || actual.some(file => !expected.has(file))) throw Error('Unexpected copied archive set');
  for (const name of names) {
    const id = name.slice('@openadminjs/'.length);
    const file = id + '.tgz';
    if (present(join(root, 'packages', id))) throw Error('Runtime source remains: ' + name);
    if (Object.keys(ts.compilerOptions?.paths ?? {}).some(key => key === name || key.startsWith(name + '/') || key === '@openadminjs/*')) throw Error('Runtime alias remains: ' + name);
    if (pkg.dependencies?.[name] !== manifest[name].version) throw Error('Runtime dependency mismatch: ' + name);
    if (pkg.pnpm?.overrides?.[name] !== 'file:./.openadminjs-runtime/' + file) throw Error('Runtime override mismatch: ' + name);
    const path = join(dir, file), stat = lstatSync(path);
    if (!stat.isFile() || stat.size > 128 * 1024 * 1024) throw Error('Invalid copied archive: ' + name);
    if (createHash('sha256').update(readFileSync(path)).digest('hex') !== manifest[name].sha256) throw Error('Copied archive checksum mismatch: ' + name);
  }
  return names.length;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const [mode, first, second] = process.argv.slice(2);
    if (mode === 'reference' && first && !second && process.argv.length === 4) {
      console.log('Verified runtime references: ' + verifyRuntimeArtifacts(first).files.size);
    } else if (mode === 'scaffold' && first && second && process.argv.length === 5) {
      console.log('Verified copied runtime archives: ' + verifyArchiveScaffold(first, second));
    } else throw Error('Expected reference <archive-dir> or scaffold <root> <archive-dir>');
  } catch {
    console.error('Provider archive preflight failed; inspect disposable inputs.');
    process.exitCode = 1;
  }
}
