// Manual workflow only. Publish exactly the checksummed, tested archives.
import {resolve} from "node:path";
import {fileURLToPath} from "node:url";
import { verifyTrackedRuntimeArtifacts } from "./ai/runtime-artifacts.mjs";
import {spawnSync} from "node:child_process";
import { lookupRegistryIntegrity } from "./ai/registry-integrity.mjs";
import { planRuntimePublication } from "./ai/runtime-release-plan.mjs";
const dir=resolve(process.argv[2]||"runtime-artifacts");
const root=fileURLToPath(new URL("../",import.meta.url));
const { manifest, files }=verifyTrackedRuntimeArtifacts(root,dir);
const requested=(process.env.RUNTIME_PACKAGES||"").split(",").map(x=>x.trim()).filter(Boolean);
const tag=process.env.RUNTIME_DIST_TAG||"next";
if(!requested.length||!["next","latest"].includes(tag))throw Error("Specify package selection and approved dist tag");
const names=Object.keys(manifest);
const selected=new Set(requested.length===1&&requested[0]==="all"?names:requested.map(n=>n.startsWith("@openadminjs/")?n:"@openadminjs/"+n));
const plan=await planRuntimePublication(manifest,files,selected,tag,lookupRegistryIntegrity);
for(const name of plan.existing)console.log("Already published identical archive: "+name);
for(const name of plan.publish){
 const r=spawnSync("npm",["publish",files.get(name).path,"--access","public","--tag",tag,"--provenance","--ignore-scripts","--registry=https://registry.npmjs.org"],{stdio:"inherit"});
 if(r.status!==0)throw Error("Publish failed: "+name);
}
