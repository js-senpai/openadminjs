import assert from "node:assert/strict";
import {test} from "vitest";
import {existsSync,mkdirSync,mkdtempSync,readFileSync,rmSync,symlinkSync,writeFileSync} from "node:fs";
import {join,dirname} from "node:path";
import {tmpdir} from "node:os";
import {migrateRuntime} from "./runtime-mode.js";

function fixture(){
 const dir=mkdtempSync(join(tmpdir(),"runtime-conflicts-")),root=join(dir,"project"),template=join(dir,"template");
 const write=(base:string,path:string,value:string)=>{const dest=join(base,path);mkdirSync(dirname(dest),{recursive:true});writeFileSync(dest,value);};
 write(template,"runtime-versions.json",JSON.stringify({"@openadminjs/core":"0.2.0-rc.1","@openadminjs/resource":"0.2.0-rc.1"}));
 for(const base of [root,template]){
  write(base,"packages/core/src/index.ts","core");
  write(base,"packages/core/src/deleted.ts","deleted");
  write(base,"packages/core/src/nested/index.ts","nested");
  write(base,"packages/resource/src/index.ts","resource");
 }
 write(root,"package.json",JSON.stringify({private:true}));
 write(root,"tsconfig.base.json",JSON.stringify({compilerOptions:{paths:{"@openadminjs/core":["packages/core/src/index.ts"]}}}));
 const original=readFileSync(join(root,"package.json"),"utf8");
 const assertUnchanged=()=>{
  assert.equal(readFileSync(join(root,"package.json"),"utf8"),original);
  assert.equal(existsSync(join(root,".openadminjs-runtime-backup")),false);
  assert.equal(existsSync(join(root,".openadminjs-runtime")),false);
 };
 return {root,template,write,assertUnchanged,cleanup:()=>rmSync(dir,{recursive:true,force:true})};
}

test("deleted files and directories require explicit acceptance and preserve the remaining sources",()=>{
 const f=fixture();
 try{
  rmSync(join(f.root,"packages/core/src/deleted.ts"));
  rmSync(join(f.root,"packages/core/src/nested"),{recursive:true});
  const expected=[join("packages/core/src/deleted.ts"),join("packages/core/src/nested")];
  assert.deepEqual(migrateRuntime(f.root,f.template).conflicts,expected);
  assert.equal(migrateRuntime(f.root,f.template,{apply:true}).applied,false);
  f.assertUnchanged();
  const result=migrateRuntime(f.root,f.template,{apply:true,acceptLocalRuntime:true});
  assert.equal(result.applied,true);
  const backup=join(f.root,result.backup,"sources/packages/core/src");
  assert.equal(readFileSync(join(backup,"index.ts"),"utf8"),"core");
  assert.equal(existsSync(join(backup,"deleted.ts")),false);
  assert.deepEqual(JSON.parse(readFileSync(join(f.root,result.backup,"migration.json"),"utf8")).conflicts,expected);
 }finally{f.cleanup();}
});
test("an absent runtime package is a conflict rather than an implicit replacement",()=>{
 const f=fixture();
 try{
  rmSync(join(f.root,"packages/resource"),{recursive:true});
  const result=migrateRuntime(f.root,f.template,{apply:true});
  assert.equal(result.applied,false);
  assert.deepEqual(result.conflicts,[join("packages/resource")]);
  f.assertUnchanged();
 }finally{f.cleanup();}
});
test("file-directory substitutions are reported without reading directories as files",()=>{
 const f=fixture();
 try{
  rmSync(join(f.root,"packages/core/src/index.ts"));
  mkdirSync(join(f.root,"packages/core/src/index.ts"));
  rmSync(join(f.root,"packages/core/src/nested"),{recursive:true});
  f.write(f.root,"packages/core/src/nested","file");
  const result=migrateRuntime(f.root,f.template,{apply:true});
  assert.equal(result.applied,false);
  assert.deepEqual(result.conflicts,[join("packages/core/src/index.ts"),join("packages/core/src/nested")]);
  f.assertUnchanged();
 }finally{f.cleanup();}
});
test("unchanged source and ignored generated output remain eligible for migration",()=>{
 const f=fixture();
 try{
  f.write(f.root,"packages/core/dist/index.js","generated");
  f.write(f.root,"packages/core/cache.tsbuildinfo","generated");
  f.write(f.template,"packages/resource/.env.example","placeholder");
  assert.deepEqual(migrateRuntime(f.root,f.template).conflicts,[]);
  assert.equal(migrateRuntime(f.root,f.template,{apply:true}).applied,true);
 }finally{f.cleanup();}
});
const symlinkTest=process.platform==="win32"?test.skip:test;
symlinkTest("dangling runtime directory symlinks are rejected before changes",()=>{
 const f=fixture();
 try{
  rmSync(join(f.root,"packages/resource"),{recursive:true});
  symlinkSync(join(f.root,"missing"),join(f.root,"packages/resource"),"dir");
  assert.throws(()=>migrateRuntime(f.root,f.template,{apply:true,acceptLocalRuntime:true}),/Symlinked runtime directory/);
  f.assertUnchanged();
 }finally{f.cleanup();}
});
test("non-directory runtime roots are rejected before changes",()=>{
 const f=fixture();
 try{
  rmSync(join(f.root,"packages/resource"),{recursive:true});
  f.write(f.root,"packages/resource","not a directory");
  assert.throws(()=>migrateRuntime(f.root,f.template,{apply:true,acceptLocalRuntime:true}),/Invalid runtime directory/);
  f.assertUnchanged();
 }finally{f.cleanup();}
});
test("initial registry scaffolding retains its existing no-conflict behavior",()=>{
 const f=fixture();
 try{
  f.write(f.root,"packages/core/src/index.ts","rendered");
  const result=migrateRuntime(f.root,f.template,{apply:true,initial:true});
  assert.equal(result.applied,true);
  assert.deepEqual(result.conflicts,[]);
  assert.equal(existsSync(join(f.root,result.backup)),false);
 }finally{f.cleanup();}
});
