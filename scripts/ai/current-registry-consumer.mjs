import { readFileSync, writeFileSync, mkdtempSync, mkdirSync, rmSync, realpathSync } from 'node:fs';
import { join, resolve, relative, isAbsolute, sep } from 'node:path';
import { createRequire } from 'node:module';
import { verifyPnpmRegistryLock } from './registry-scaffold-lock.mjs';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { inspectCandidateRegistry } from './candidate-registry.mjs';
import { verifyConsumerLock } from './recovery-lib.mjs';
import { requireCleanConsumerAudit } from './consumer-audit.mjs';
import { readScaffoldContract, validateScaffoldContract } from './scaffold-contract.mjs';
import { runtimeNames } from '../runtime-inventory.mjs';
import { randomBytes } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { registryProviderPlan, withRegistryDatabase } from './registry-provider.mjs';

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

export async function verifyCurrentConsumer(root, cliDirectory, runtimeDirectory, { installedTools, providerSelection = 'none' } = {}) {
  const providers=registryProviderPlan(providerSelection);
  if(providers.length&&!installedTools)throw Error('Installed registry acceptance requires tooling directory');
  if(providers.some(p=>p!=='sqlite')&&process.env.GITHUB_ACTIONS!=='true')throw Error('External registry providers require disposable CI');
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
    function run(command, args, directory = cwd, extra = {}, quiet = false, timeout = 300_000) {
      const result = spawnSync(command, args, { cwd: directory, env: { ...env, ...extra },
        stdio: quiet ? 'ignore' : 'inherit', timeout });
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
    const fixturePassword = randomBytes(24).toString('hex');
    for (const pm of ['pnpm', 'npm', 'yarn']) {
      const name = 'registry-' + pm;
      run(process.execPath, [cli, 'create', name, '--pm', pm, '--db', 'sqlite', '--admin-email', 'admin@example.test',
        '--admin-password-env', 'OA_FIXTURE_PASSWORD', '--skip-redis', '--no-git', '--non-interactive', '--no-install',
        '--runtime', 'registry'], generated, { OA_FIXTURE_PASSWORD: fixturePassword }, true);
      validateScaffoldContract(readScaffoldContract(join(generated, name), versions), versions);
      scaffolds.push({ packageManager: pm, status: 'passed-generation-only' });
    }
    const installedProviders=[];
    if (providers.length) {
      const tools = resolve(installedTools);
      const parse = createRequire(join(tools, 'package.json'))('js-yaml').load;
      const executeDocker=async args=>{const result=spawnSync('docker',args,{stdio:'ignore',timeout:120_000});return !result.error&&!result.signal&&result.status===0;};
      for(const provider of providers) await withRegistryDatabase(provider,{ci:process.env.GITHUB_ACTIONS==='true',runId:process.env.GITHUB_RUN_ID,attempt:process.env.GITHUB_RUN_ATTEMPT,exec:executeDocker,wait:()=>delay(2000)},async databaseUrl=>{
      const project = join(generated, provider==='sqlite'?'registry-pnpm':'registry-'+provider);
      if(provider!=='sqlite'){
        run(process.execPath,[cli,'create','registry-'+provider,'--pm','pnpm','--db',provider,'--db-url',databaseUrl,'--admin-email','admin@example.test','--admin-password-env','OA_FIXTURE_PASSWORD','--skip-redis','--no-git','--non-interactive','--no-install','--runtime','registry'],generated,{OA_FIXTURE_PASSWORD:fixturePassword},true);
        validateScaffoldContract(readScaffoldContract(project,versions),versions);
      }
      const lockPath=join(project,'pnpm-lock.yaml');
      const verifyLock=()=>verifyPnpmRegistryLock(parse(readFileSync(lockPath,'utf8')),packages);
      const registry='--registry=https://registry.npmjs.org';
      run('pnpm',['install','--lockfile-only','--no-frozen-lockfile','--ignore-scripts','--config.engine-strict=true',registry],project);
      verifyLock();
      run(process.execPath,[join(root,'scripts/ai/scaffold-audit.mjs'),project],project);
      const lockBefore=readFileSync(lockPath,'utf8');
      const scriptEnv={NPM_CONFIG_IGNORE_SCRIPTS:'false',DATABASE_URL:databaseUrl};
      run('pnpm',['install','--frozen-lockfile','--ignore-scripts=false','--config.engine-strict=true',registry],project,scriptEnv);
      if(readFileSync(lockPath,'utf8')!==lockBefore)throw Error('Registry scaffold lock changed during installation');
      verifyLock();
      const store=realpathSync(join(project,'node_modules','.pnpm'));
      for(const entry of packages.filter(p=>p.name!=='openadminjs')){
        const path=realpathSync(join(project,'node_modules',entry.name,'package.json'));
        const rel=relative(store,path);
        if(!rel||rel==='..'||rel.startsWith('..'+sep)||isAbsolute(rel))throw Error('Runtime not installed in scaffold virtual store: '+entry.name);
        const installed=JSON.parse(readFileSync(path,'utf8'));
        if(installed.name!==entry.name||installed.version!==entry.version)throw Error('Registry scaffold installed identity mismatch: '+entry.name);
      }
      validateScaffoldContract(readScaffoldContract(project,versions),versions);
      run('pnpm',['exec','prisma','validate','--schema','prisma/schema.prisma'],project,scriptEnv);
      for(const command of ['db:init','db:seed','schema:check','build'])run('pnpm',[command],project,scriptEnv,false,480_000);
      run(process.execPath,['scripts/install-crm.mjs','--dry-run'],project,scriptEnv);
      const smoke=join(tools,'installed-smoke.mjs');
      writeFileSync(smoke,readFileSync(join(root,'scripts/installed-smoke.mjs')));
      const evidence=join(process.env.RUNNER_TEMP||cwd,'registry-provider-evidence',provider);
      mkdirSync(evidence,{recursive:true});
      run(process.execPath,[smoke,project],project,{...scriptEnv,QA_ADMIN_PASSWORD:fixturePassword,RUNNER_TEMP:evidence},false,600_000);
      installedProviders.push({provider,packageManager:'pnpm',status:'passed'});
      console.log('Installed public registry scaffold passed: '+provider);
      });
    }
    const installedScaffoldBrowser=installedProviders.length?'passed-pnpm-'+installedProviders.map(p=>p.provider).join('+'):'not-run';
    return { scope: 'current-registry-consumer', registryReady: true, packageInstall: 'passed',
      packageSmoke: 'passed', generatedScaffolds: scaffolds, installedScaffoldBrowser, installedProviders, packages };
  } finally { rmSync(cwd, { recursive: true, force: true }); }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const [root,cli,runtime,flag,providerSelection,installedTools,...extra]=process.argv.slice(2);
    if(!root||!cli||!runtime||extra.length||(flag!==undefined&&(flag!=='--installed-provider'||!providerSelection||!installedTools)))throw Error('Expected repository root, CLI archive directory, runtime archive directory and optional --installed-provider PROVIDER TOOLING_DIRECTORY');
    console.log(JSON.stringify(await verifyCurrentConsumer(resolve(root),resolve(cli),resolve(runtime),{providerSelection,installedTools}),null,2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
