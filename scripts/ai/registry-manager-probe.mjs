import { readFileSync, writeFileSync, mkdtempSync, mkdirSync, rmSync, realpathSync } from 'node:fs';
import { join, resolve, relative, isAbsolute, sep } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { randomBytes } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { inspectCandidateRegistry } from './candidate-registry.mjs';
import { currentConsumerPlan } from './current-registry-consumer.mjs';
import { verifyConsumerLock } from './recovery-lib.mjs';
import { requireCleanConsumerAudit } from './consumer-audit.mjs';
import { readScaffoldContract, validateScaffoldContract } from './scaffold-contract.mjs';
import { verifyNpmScaffoldLock, verifyYarnScaffoldLock, cleanManagerAudit } from './registry-manager-lock.mjs';

const [reference, cliArchive, runtimeArchive, toolPath, manager, mode, ...extra] = process.argv.slice(2);
if (!reference || !cliArchive || !runtimeArchive || !toolPath || !['npm','yarn'].includes(manager) || !['published','source-candidate'].includes(mode) || extra.length || process.env.GITHUB_ACTIONS !== 'true') throw Error('Expected disposable CI and explicit npm or yarn profile');
const root = fileURLToPath(new URL('../../', import.meta.url));
const referenceId = mode === 'source-candidate' ? '49801375326' : process.env.REFERENCE_RUN_ID;
if (!/^[1-9][0-9]*$/.test(referenceId ?? '')) throw Error('Missing verified reference run ID');
if (mode === 'published' && resolve(reference) !== resolve(root)) throw Error('Published acceptance requires exact checked-out reference');
const tools = resolve(toolPath);
const packages = currentConsumerPlan(await inspectCandidateRegistry(resolve(reference), resolve(cliArchive), resolve(runtimeArchive)));
const versions = Object.fromEntries(packages.filter(p=>p.name!=='openadminjs').map(p=>[p.name,p.version]));
const cwd = mkdtempSync(join(tmpdir(),'oa-manager-'+manager+'-'));
const registry = '--registry=https://registry.npmjs.org';
try {
  const user = join(cwd,'user.npmrc'), global = join(cwd,'global.npmrc');
  writeFileSync(user,'');writeFileSync(global,'');
  const env = {...process.env,NPM_CONFIG_REGISTRY:'https://registry.npmjs.org',NPM_CONFIG_USERCONFIG:user,NPM_CONFIG_GLOBALCONFIG:global,NPM_CONFIG_CACHE:join(cwd,'npm-cache'),YARN_CACHE_FOLDER:join(cwd,'yarn-cache'),NPM_CONFIG_ENGINE_STRICT:'true',NPM_CONFIG_IGNORE_SCRIPTS:'true'};
  delete env.NODE_AUTH_TOKEN;delete env.NPM_TOKEN;
  function run(command,args,dir=cwd,overrides={},timeout=300000) {
    const r=spawnSync(command,args,{cwd:dir,env:{...env,...overrides},stdio:'inherit',timeout});
    if(r.error||r.signal||r.status!==0)throw Error('Manager acceptance failed: '+command+' '+args[0]);
  }
  let cliPath=join(root,'packages/cli/dist/index.js');
  if(mode==='published') {
  const cliEntry=packages.find(p=>p.name==='openadminjs');
  writeFileSync(join(cwd,'package.json'),JSON.stringify({private:true,dependencies:{openadminjs:cliEntry.version}}));
  run('npm',['install','--package-lock-only','--ignore-scripts','--no-audit','--no-fund',registry]);
  const verifyCli=()=>verifyConsumerLock(JSON.parse(readFileSync(join(cwd,'package-lock.json'),'utf8')),[cliEntry]);
  verifyCli();
  requireCleanConsumerAudit(cwd,(cmd,args,opts)=>spawnSync(cmd,args,{...opts,env}));
  run('npm',['ci','--ignore-scripts','--no-audit','--no-fund',registry]);verifyCli();
  const installedCli=JSON.parse(readFileSync(join(cwd,'node_modules/openadminjs/package.json'),'utf8'));
  if(installedCli.name!==cliEntry.name||installedCli.version!==cliEntry.version)throw Error('Installed CLI identity mismatch');
  cliPath=join(cwd,'node_modules/openadminjs/dist/index.js');
  }
  const generated=join(cwd,'generated');mkdirSync(generated);
  const fixturePassword=randomBytes(24).toString('hex'),databaseUrl='file:./dev.db';
  run(process.execPath,[cliPath,'create','registry-app','--pm',manager,'--db','sqlite','--admin-email','admin@example.test','--admin-password-env','OA_FIXTURE_PASSWORD','--skip-redis','--no-git','--non-interactive','--no-install','--runtime','registry'],generated,{OA_FIXTURE_PASSWORD:fixturePassword});
  const project=join(generated,'registry-app');
  validateScaffoldContract(readScaffoldContract(project,versions),versions);
  const lockPath=join(project,manager==='npm'?'package-lock.json':'yarn.lock');
  const parseYarn=manager==='yarn'?createRequire(join(tools,'package.json'))('@yarnpkg/lockfile').parse:null;
  const verifyLock=()=>{
    const raw=readFileSync(lockPath,'utf8');
    if(manager==='npm')verifyNpmScaffoldLock(JSON.parse(raw),packages);
    else verifyYarnScaffoldLock(parseYarn(raw),packages);
    return raw;
  };
  if(manager==='npm')run('npm',['install','--package-lock-only','--ignore-scripts','--no-audit','--no-fund',registry],project);
  else run('yarn',['install','--ignore-scripts','--non-interactive',registry],project);
  const before=verifyLock();
  for(const scope of ['prod','all']){
    const args=manager==='npm'?['audit',scope==='prod'?'--omit=dev':'--include=dev','--package-lock-only','--json',registry]:['audit','--json',...(scope==='prod'?['--groups','dependencies optionalDependencies']:[]),registry];
    const r=spawnSync(manager,args,{cwd:project,env,encoding:'utf8',timeout:120000,maxBuffer:32*1024*1024,stdio:['ignore','pipe','pipe']});
    const clean=!r.error&&!r.signal&&cleanManagerAudit(manager,r.stdout,r.status);
    console.log(JSON.stringify({manager,scope,status:clean?'clean':'not-clean-or-unavailable'}));
    if(!clean)throw Error('Manager dependency audit failed: '+manager+' '+scope);
  }
  const scriptEnv={NPM_CONFIG_IGNORE_SCRIPTS:'false',DATABASE_URL:databaseUrl};
  if(manager==='npm')run('npm',['ci','--ignore-scripts=false','--no-audit','--no-fund',registry],project,scriptEnv);
  else run('yarn',['install','--frozen-lockfile','--force','--non-interactive',registry],project,scriptEnv);
  if(verifyLock()!==before)throw Error('Manager lock changed during install');
  for(const [name,version] of Object.entries(versions)){
    const path=realpathSync(join(project,'node_modules',name,'package.json'));
    const rel=relative(realpathSync(join(project,'node_modules')),path);
    if(!rel||rel==='..'||rel.startsWith('..'+sep)||isAbsolute(rel))throw Error('Runtime outside installed node_modules: '+name);
    const p=JSON.parse(readFileSync(path,'utf8'));if(p.name!==name||p.version!==version)throw Error('Installed runtime identity mismatch: '+name);
  }
  validateScaffoldContract(readScaffoldContract(project,versions),versions);
  run(join(project,'node_modules/.bin/prisma'),['validate','--schema','prisma/schema.prisma'],project,scriptEnv);
  for(const app of ['admin','web']){
    const fromApp=createRequire(join(project,'apps',app,'package.json'));
    const fromNext=createRequire(fromApp.resolve('next/package.json'));
    for(const name of ['react','react-dom']){
      const appPath=fromApp.resolve(name+'/package.json'),nextPath=fromNext.resolve(name+'/package.json');
      console.log(JSON.stringify({manager,app,package:name,appVersion:fromApp(name+'/package.json').version,nextVersion:fromNext(name+'/package.json').version,sameInstance:realpathSync(appPath)===realpathSync(nextPath)}));
    }
  }
  for(const command of ['db:init','db:seed','schema:check','build'])run(manager,['run',command],project,scriptEnv,480000);
  const smoke=join(tools,'installed-smoke.mjs');writeFileSync(smoke,readFileSync(join(root,'scripts/installed-smoke.mjs')));
  const evidence=join(process.env.RUNNER_TEMP,'manager-evidence',manager);mkdirSync(evidence,{recursive:true});
  run(process.execPath,[smoke,project,manager],project,{...scriptEnv,QA_ADMIN_PASSWORD:fixturePassword,RUNNER_TEMP:evidence},600000);
  console.log(JSON.stringify({manager,provider:'sqlite',status:'passed',mode,reference:referenceId,cliVersion:packages.find(p=>p.name==='openadminjs').version}));
} finally {rmSync(cwd,{recursive:true,force:true});}
