import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const launcher = fileURLToPath(new URL('./run-workspaces.mjs', import.meta.url));
test('npm workspace launcher starts both long-running scripts and propagates failure', {skip:process.platform==='win32'}, () => {
  const dir=mkdtempSync(join(tmpdir(),'oa-launch-'));
  try {
    const fixture=join(dir,'npm.mjs'),marker=join(dir,'marker'),ready=join(dir,'ready');
    writeFileSync(fixture, "import {appendFileSync,existsSync} from 'node:fs';\n"+
      "const workspace=process.argv[4];appendFileSync(process.env.MARKER,workspace+'\\n');\n"+
      "if(workspace.endsWith('/api')){const t=setInterval(()=>{if(existsSync(process.env.READY)){clearInterval(t);process.exit(7)}},20)}else{appendFileSync(process.env.READY,'ready');setInterval(()=>{},1000)}\n");
    const result=spawnSync(process.execPath,[launcher,'start'],{cwd:dir,env:{...process.env,npm_execpath:fixture,MARKER:marker,READY:ready},encoding:'utf8',timeout:15000});
    assert.equal(result.status,7,result.stderr);
    assert.deepEqual(readFileSync(marker,'utf8').trim().split('\n').sort(),['--workspace=@openadminjs/admin','--workspace=@openadminjs/api']);
  } finally {rmSync(dir,{recursive:true,force:true});}
});
test('launcher rejects unexpected mode and missing absolute npm path',()=>{
  for(const [mode,path] of [['other','/tmp/npm.js'],['start','relative.js']]){
    const result=spawnSync(process.execPath,[launcher,mode],{env:{...process.env,npm_execpath:path},encoding:'utf8',timeout:5000});
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/Run npm run dev or npm start/);
  }
});
