import { readFileSync, writeFileSync, mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { inspectCandidateRegistry } from './candidate-registry.mjs';
import { verifyConsumerLock } from './recovery-lib.mjs';
import { requireCleanConsumerAudit } from './consumer-audit.mjs';
import { readScaffoldContract, validateScaffoldContract } from './scaffold-contract.mjs';
import { runtimeNames } from '../runtime-inventory.mjs';
import { randomBytes } from 'node:crypto';

// Only used with a report freshly derived from verified local release artifacts.
export function currentConsumerPlan(report) {
  const expected = new Set(['openadminjs', ...runtimeNames.map(name => '@openadminjs/' + name)]);
  if (report?.registryReady !== true || !Array.isArray(report.packages) ||
      report.packages.length !== expected.size ||
      report.packages.some(p => !expected.delete(p.name) || p.status !== 'match' ||
        typeof p.version !== 'string' || !/^sha512-[A-Za-z0-9+/]{86}==$/.test(p.integrity))) {
    throw Error('Current registry candidate is not fully verified');
  }
  return report.packages.map(p => ({ name: p.name, version: p.version, expectedIntegrity: p.integrity }));
}

export async function verifyCurrentConsumer(root, cliDirectory, runtimeDirectory) {
  const report = await inspectCandidateRegistry(root, cliDirectory, runtimeDirectory);
  const packages = currentConsumerPlan(report);
  const versions = Object.fromEntries(packages.filter(p => p.name !== 'openadminjs').map(p => [p.name, p.version]));
  const cwd = mkdtempSync(join(tmpdir(), 'oa-current-registry-'));
  try {
    const userConfig = join(cwd, 'user.npmrc');
    const globalConfig = join(cwd, 'global.npmrc');
    writeFileSync(userConfig, '');
    writeFileSync(globalConfig, '');
    const env = { ...process.env, NPM_CONFIG_REGISTRY: 'https://registry.npmjs.org',
      NPM_CONFIG_USERCONFIG: userConfig, NPM_CONFIG_GLOBALCONFIG: globalConfig, NPM_CONFIG_CACHE: join(cwd, 'npm-cache'),
      NPM_CONFIG_IGNORE_SCRIPTS: 'true', NPM_CONFIG_ENGINE_STRICT: 'true' };
    delete env.NODE_AUTH_TOKEN;
    delete env.NPM_TOKEN;
    function run(command, args, directory = cwd, extra = {}, quiet = false) {
      const result = spawnSync(command, args, { cwd: directory, env: { ...env, ...extra },
        stdio: quiet ? 'ignore' : 'inherit', timeout: 300_000 });
      if (result.error || result.signal || result.status !== 0) throw Error('Current registry consumer step failed: ' + command);
    }
    writeFileSync(join(cwd, 'package.json'), JSON.stringify({ private: true, type: 'module',
      dependencies: Object.fromEntries(packages.map(p => [p.name, p.version])) }));
    run('npm', ['install', '--package-lock-only', '--ignore-scripts', '--no-audit', '--no-fund', '--engine-strict', '--registry=https://registry.npmjs.org']);
    const readLock = () => JSON.parse(readFileSync(join(cwd, 'package-lock.json'), 'utf8'));
    verifyConsumerLock(readLock(), packages);
    requireCleanConsumerAudit(cwd, (command, args, options) => spawnSync(command, args, { ...options, env }));
    run('npm', ['ci', '--ignore-scripts', '--no-audit', '--no-fund', '--engine-strict', '--registry=https://registry.npmjs.org']);
    verifyConsumerLock(readLock(), packages);
    for (const entry of packages) {
      const installed = JSON.parse(readFileSync(join(cwd, 'node_modules', entry.name, 'package.json'), 'utf8'));
      if (installed.name !== entry.name || installed.version !== entry.version) throw Error('Installed package identity mismatch: ' + entry.name);
    }
    writeFileSync(join(cwd, 'smoke.mjs'), readFileSync(join(root, 'scripts/runtime-consumer.mjs')));
    run(process.execPath, ['smoke.mjs']);
    const cli = join(cwd, 'node_modules/openadminjs/dist/index.js');
    run(process.execPath, [cli, '--help']);
    const generated = join(cwd, 'generated');
    mkdirSync(generated);
    const scaffolds = [];
    for (const pm of ['pnpm', 'npm', 'yarn']) {
      const name = 'registry-' + pm;
      run(process.execPath, [cli, 'create', name, '--pm', pm, '--db', 'sqlite', '--admin-email', 'admin@example.test',
        '--admin-password-env', 'OA_FIXTURE_PASSWORD', '--skip-redis', '--no-git', '--non-interactive', '--no-install',
        '--runtime', 'registry'], generated, { OA_FIXTURE_PASSWORD: randomBytes(24).toString('hex') }, true);
      validateScaffoldContract(readScaffoldContract(join(generated, name), versions), versions);
      scaffolds.push({ packageManager: pm, status: 'passed-generation-only' });
    }
    return { scope: 'current-registry-consumer', registryReady: true, packageInstall: 'passed',
      packageSmoke: 'passed', generatedScaffolds: scaffolds, installedScaffoldBrowser: 'not-run', packages };
  } finally { rmSync(cwd, { recursive: true, force: true }); }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const [root, cli, runtime, ...extra] = process.argv.slice(2);
    if (!root || !cli || !runtime || extra.length) throw Error('Expected repository root, CLI archive directory and runtime archive directory');
    console.log(JSON.stringify(await verifyCurrentConsumer(resolve(root), resolve(cli), resolve(runtime)), null, 2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
