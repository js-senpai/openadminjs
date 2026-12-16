import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { lstatSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const portable = [
  'scripts/test-release.test.mjs',
  'scripts/runtime-inventory.test.mjs',
  'scripts/runtime-engine.test.mjs',
  'scripts/ai/registry-integrity.test.mjs',
  'scripts/ai/runtime-release-plan.test.mjs',
  'scripts/ai/current-registry-consumer.test.mjs',
  'scripts/ai/registry-manager-lock.test.mjs',
  'scripts/run-workspaces.test.mjs',
];
const archive = ['scripts/ai/candidate-registry.test.mjs', 'scripts/ai/provider-archive-check.test.mjs'];

export function releaseTestFiles({ workspace = false, platform = process.platform } = {}) {
  return workspace && platform !== 'linux' ? [...portable] : [...portable, ...archive];
}

export function requireReleaseTestFiles(root, files) {
  for (const file of files) {
    try {
      if (!lstatSync(resolve(root, file)).isFile()) throw Error('Not a regular file');
    } catch {
      throw Error('Missing mandatory release test: ' + file);
    }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const args = process.argv.slice(2);
  if (args.length > 1 || (args.length === 1 && args[0] !== '--workspace')) {
    console.error('Usage: node scripts/test-release.mjs [--workspace]');
    process.exitCode = 1;
  } else {
    const workspace = args[0] === '--workspace';
    if (workspace && process.platform !== 'linux') {
      console.log('Portable release tests only; run pnpm test:release on Linux with GNU tar and symlink support for the full suite.');
    }
    const root = fileURLToPath(new URL('../', import.meta.url));
    const files = releaseTestFiles({ workspace });
    requireReleaseTestFiles(root, files);
    const result = spawnSync(process.execPath, ['--test', ...files], { cwd: root, stdio: 'inherit' });
    process.exitCode = result.status ?? 1;
  }
}
