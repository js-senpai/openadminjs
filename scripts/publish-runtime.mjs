// Manual workflow only. Publish exactly the checksummed, tested archives.
import {resolve} from "node:path";
import {fileURLToPath} from "node:url";
import { verifyTrackedRuntimeArtifacts } from "./ai/runtime-artifacts.mjs";
import {spawnSync} from "node:child_process";
import { lookupRegistryIntegrity } from "./ai/registry-integrity.mjs";
import { executeRuntimePublication } from "./ai/runtime-release-plan.mjs";
const dir=resolve(process.argv[2]||"runtime-artifacts");
const root=fileURLToPath(new URL("../",import.meta.url));
const { manifest, files }=verifyTrackedRuntimeArtifacts(root,dir);
const requested=(process.env.RUNTIME_PACKAGES||"").split(",").map(x=>x.trim()).filter(Boolean);
const tag=process.env.RUNTIME_DIST_TAG||"next";
if(!requested.length||!["next","latest"].includes(tag))throw Error("Specify package selection and approved dist tag");
const names=Object.keys(manifest);
const selected=new Set(requested.length===1&&requested[0]==="all"?names:requested.map(n=>n.startsWith("@openadminjs/")?n:"@openadminjs/"+n));
await executeRuntimePublication(manifest,files,selected,tag,{
 lookup:lookupRegistryIntegrity,
 publish(name,path,distTag){
  const r=spawnSync("npm",["publish",path,"--access","public","--tag",distTag,"--provenance","--ignore-scripts","--registry=https://registry.npmjs.org"],{stdio:"inherit"});
  if(r.status!==0)throw Error("Publish failed: "+name+"; stop and investigate registry before any retry");
 },
 onExisting:name=>console.log("Already published identical archive: "+name),
 onVerified:name=>console.log("Verified published archive integrity: "+name),
 onPending:(name,ms,attempt)=>console.log("Registry metadata pending for "+name+"; read-only retry "+attempt+" in "+ms+" ms"),
});
