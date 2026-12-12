import {describe,it,expect} from "vitest";
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,rmSync,existsSync} from "node:fs";
import {join,dirname} from "node:path";
import {tmpdir} from "node:os";
import {upgradeManaged,writeManagedBaseline} from "./upgrade.js";
describe("managed patch",()=>{
 it("previews, preserves local changes, applies clean files and rolls back",()=>{
  const root=mkdtempSync(join(tmpdir(),"oajs-upgrade-")),project=join(root,"project"),template=join(root,"template"),path="packages/core/src/index.ts";
  try{
   for(const dir of [project,template])mkdirSync(dirname(join(dir,path)),{recursive:true});
   writeFileSync(join(project,path),"old");writeFileSync(join(template,path),"new");
   writeManagedBaseline(project);
   expect(upgradeManaged(project,template)[0]?.status).toBe("update");
   expect(readFileSync(join(project,path),"utf8")).toBe("old");
   writeFileSync(join(project,path),"user edit");
   expect(upgradeManaged(project,template,{apply:true})[0]?.status).toBe("conflict");
   expect(readFileSync(join(project,path),"utf8")).toBe("user edit");
   writeFileSync(join(project,path),"old");
   upgradeManaged(project,template,{apply:true});
   expect(readFileSync(join(project,path),"utf8")).toBe("new");
   upgradeManaged(project,template,{rollback:true});
   expect(readFileSync(join(project,path),"utf8")).toBe("old");
  }finally{rmSync(root,{recursive:true,force:true});}
 });
 it("refuses a batch with one conflicting file without applying any clean change",()=>{
  const root=mkdtempSync(join(tmpdir(),"oajs-upgrade-atomic-")),project=join(root,"project"),template=join(root,"template");
  const a="packages/core/src/a.ts",b="packages/core/src/b.ts";
  try{
   for(const dir of [project,template])mkdirSync(dirname(join(dir,a)),{recursive:true});
   for(const path of [a,b]){writeFileSync(join(project,path),"old");writeFileSync(join(template,path),"new");}
   writeManagedBaseline(project);
   writeFileSync(join(project,b),"local customization");
   const plan=upgradeManaged(project,template,{apply:true});
   expect(plan).toEqual(expect.arrayContaining([{path:a,status:"update"},{path:b,status:"conflict"}]));
   expect(readFileSync(join(project,a),"utf8")).toBe("old");
   expect(readFileSync(join(project,b),"utf8")).toBe("local customization");
   expect(existsSync(join(project,".openadminjs-patch-backup"))).toBe(false);
  }finally{rmSync(root,{recursive:true,force:true});}
 });
 it("refuses rollback after user edits the patched file, preserving the backup",()=>{
  const root=mkdtempSync(join(tmpdir(),"oajs-rollback-conflict-")),project=join(root,"project"),template=join(root,"template"),path="packages/core/src/index.ts";
  try{
   for(const dir of [project,template])mkdirSync(dirname(join(dir,path)),{recursive:true});
   writeFileSync(join(project,path),"old");writeFileSync(join(template,path),"new");
   writeManagedBaseline(project);
   upgradeManaged(project,template,{apply:true});
   writeFileSync(join(project,path),"post-upgrade local edit");
   expect(upgradeManaged(project,template,{rollback:true})).toEqual([{path,status:"conflict"}]);
   expect(readFileSync(join(project,path),"utf8")).toBe("post-upgrade local edit");
   expect(readFileSync(join(project,".openadminjs-patch-backup",path),"utf8")).toBe("old");
  }finally{rmSync(root,{recursive:true,force:true});}
 });

});
