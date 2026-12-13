import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const source = readFileSync("site/assets/js/landing-tour.js", "utf8");
function element(textContent = "") {
  const handlers = new Map(), attributes = new Map(), properties = new Map(), classes = new Set();
  return {
    textContent, value: "", hidden: false, open: false, parentElement: null, focused: false,
    style: {
      setProperty: (key, value) => properties.set(key, value),
      removeProperty: key => properties.delete(key),
      getPropertyValue: key => properties.get(key) ?? "",
    },
    classList: {
      toggle: (key, enabled) => enabled ? classes.add(key) : classes.delete(key),
      contains: key => classes.has(key),
    },
    addEventListener: (event, handler) => handlers.set(event, handler),
    fire: (event, payload = {}) => handlers.get(event)?.(payload),
    getAttribute: key => attributes.get(key) ?? null,
    setAttribute: (key, value) => attributes.set(key, String(value)),
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 100, height: 100 }),
    focus() { this.focused = true; },
  };
}
function group(items = [], selectors = {}) {
  return {
    querySelector: key => selectors[key] ?? null,
    querySelectorAll: key => selectors[key] ?? (key === "details" ? items : []),
  };
}
const heroTabs = ["resource","fields","access"].map(key => { const e=element();e.setAttribute("data-oc-hero-tab",key);return e; });
const heroPanels=["resource","fields","access"].map(key=>{const e=element();e.setAttribute("data-oc-hero-panel",key);return e;});
const heroCode=element(),heroLabel=element(),hero=group([],{ "[data-oc-hero-code]":heroCode,"[data-oc-hero-status]":heroLabel });
hero.querySelectorAll=key=>key==="[data-oc-hero-tab]"?heroTabs:[];
const stepButtons=["0","1","2"].map(key=>{const e=element();e.setAttribute("data-oc-step-select",key);return e;});
const steps=Array.from({length:3},()=>element()),layers=Array.from({length:3},()=>element()),indicators=Array.from({length:3},()=>element());
const stage=element(),stageTitle=element(),stageDescription=element(),workflow=group([],{ "[data-oc-stage]":stage,"[data-oc-stage-title]":stageTitle,"[data-oc-stage-description]":stageDescription });
workflow.querySelectorAll=key=>({ "[data-oc-step-select]":stepButtons,"[data-oc-step]":steps,"[data-oc-layer]":layers,"[data-oc-indicator]":indicators }[key]??[]);
const archButtons=["core","data","api","ui","extend"].map(key=>{const e=element();e.setAttribute("data-oc-architecture-select",key);return e;});
const archNodes=["core","data","api","ui","extend"].map(key=>{const e=element();e.setAttribute("data-oc-architecture-node",key);return e;});
const archTitle=element(),archDesc=element(),architecture=group([],{ "[data-oc-architecture-title]":archTitle,"[data-oc-architecture-description]":archDesc });
const moduleButtons=["foundation","access","application","extensions"].map(key=>{const e=element();e.setAttribute("data-oc-module-select",key);return e;});
const moduleGroups=moduleButtons.map(button=>{const g=element();g.querySelector=key=>key==="[data-oc-module-select]"?button:null;return g;});
const moduleTitle=element(),moduleDesc=element(),moduleCount=element(),moduleInspector=group([],{ "[data-oc-module-title]":moduleTitle,"[data-oc-module-description]":moduleDesc,"[data-oc-module-packages]":moduleCount });
const extTabs=["action","hook","plugin"].map(key=>{const e=element();e.setAttribute("data-oc-extension-tab",key);return e;});
const extCode=element(),extNote=element(),extension=group([],{ "[data-oc-extension-code]":extCode,"[data-oc-extension-note]":extNote });
extension.querySelectorAll=key=>key==="[data-oc-extension-tab]"?extTabs:[];
const ownershipTabs=["project","runtime"].map(key=>{const e=element();e.setAttribute("data-oc-ownership-tab",key);return e;});
const ownershipNote=element(),ownership=group([],{ "[data-oc-ownership-note]":ownershipNote });
ownership.querySelectorAll=key=>key==="[data-oc-ownership-tab]"?ownershipTabs:[];
const terminalTabs=["create","run"].map(key=>{const e=element();e.setAttribute("data-oc-terminal-tab",key);return e;});
const terminalCode=element(),terminal=group([],{ "[data-oc-terminal-code]":terminalCode });
terminal.querySelectorAll=key=>key==="[data-oc-terminal-tab]"?terminalTabs:[];
const exampleButtons=["crm","cms","api"].map(key=>{const e=element();e.setAttribute("data-oc-example-select",key);return e;});
const exampleKind=element(),exampleTitle=element(),exampleDesc=element(),exampleCode=element(),exampleInspector=group([],{ "[data-oc-example-kind]":exampleKind,"[data-oc-example-title]":exampleTitle,"[data-oc-example-description]":exampleDesc,"[data-oc-example-code]":exampleCode });
const engButtons=["specify","implement","verify"].map(key=>{const e=element();e.setAttribute("data-oc-engineering-select",key);e.parentElement=element();return e;});
const engTitle=element(),engDesc=element(),engineering=group([],{ "[data-oc-engineering-title]":engTitle,"[data-oc-engineering-description]":engDesc });
const faqItems=["What is OpenAdminJS? An open-source admin framework.","Can I use my own schema? Yes, use Prisma.","Is V2 ready for npm? The registry release is pending.","Does UI replace API authorization? No, server-side authorization is required.","Can I customize the admin? Yes, through supported extension points."].map(text=>element(text));
const faqList=group(faqItems);
const finalScene=element(),backTop=element(),progress=element();
const selectors={
  "[data-oc-hero-demo]":hero,"[data-oc-story]":workflow,"[data-oc-architecture-inspector]":architecture,
  "[data-oc-module-inspector]":moduleInspector,"[data-oc-extension]":extension,"[data-oc-ownership]":ownership,
  ".oc-terminal":terminal,"[data-oc-example-inspector]":exampleInspector,"[data-oc-engineering-inspector]":engineering,
  "[data-oc-faq-list]":faqList,
  "[data-oc-final]":finalScene,"[data-oc-back-top]":backTop,"[data-oc-scroll-progress]":progress,
};
const requestButtons=["read","denied"].map(key=>{const e=element();e.setAttribute("data-oc-request",key);return e;});
const requestSteps=Array.from({length:4},()=>element());
const requestPolicy=element(),requestData=element(),requestResult=element(),requestResponse=element(),requestNote=element(),requestControls=element();
const requestStory=group([],{".oc-request-controls":requestControls,"[data-oc-request-policy]":requestPolicy,"[data-oc-request-data]":requestData,"[data-oc-request-result]":requestResult,"[data-oc-request-response]":requestResponse,"[data-oc-request-note]":requestNote});
requestStory.querySelectorAll=key=>({"[data-oc-request]":requestButtons,"[data-oc-request-step]":requestSteps}[key]??[]);
selectors["[data-oc-request-story]"]=requestStory;
const all={
  "[data-oc-hero-panel]":heroPanels,
  "[data-oc-architecture-select]":archButtons,"[data-oc-architecture-node]":archNodes,
  "[data-oc-module-select]":moduleButtons,"[data-oc-module]":moduleGroups,
  "[data-oc-example-select]":exampleButtons,"[data-oc-engineering-select]":engButtons,
};
const document={querySelector:key=>selectors[key]??null,querySelectorAll:key=>all[key]??[],documentElement:{scrollHeight:1000}};
const windowHandlers=new Map();let scrollArgs=null;
const window={innerHeight:500,scrollY:250,addEventListener:(key,fn)=>windowHandlers.set(key,fn),matchMedia:()=>({matches:false}),scrollTo:args=>{scrollArgs=args;}};
runInNewContext(source,{document,window,Array,Math,String,Number});

heroTabs[1].fire("click");
assert.match(heroCode.textContent,/email/);
assert.equal(heroLabel.textContent,"FIELD METADATA");
assert.equal(heroTabs[1].getAttribute("aria-pressed"),"true");
assert.equal(heroPanels[0].hidden,true);
assert.equal(heroPanels[1].hidden,false);
assert.equal(heroPanels[2].hidden,true);
requestButtons[1].fire("click");
assert.equal(requestData.textContent,"Not reached");
assert.equal(requestResult.textContent,"Reject request");
assert.equal(requestSteps[2].classList.contains("oc-request-blocked"),true);
requestButtons[0].fire("click");
assert.equal(requestData.textContent,"Query allowed");
assert.equal(requestSteps[2].classList.contains("oc-request-blocked"),false);
stepButtons[2].fire("click");
assert.equal(stageTitle.textContent,"03 / ADMIN WORKSPACE");
assert.match(stageDescription.textContent,/API enforces/);
assert.equal(stepButtons[2].getAttribute("aria-pressed"),"true");
assert.equal(layers[2].style.getPropertyValue("--oc-layer-emphasis"),"1");
archButtons[2].fire("click");
assert.equal(archTitle.textContent,"NestJS · server API");
assert.match(archDesc.textContent,/server-side/);
assert.equal(archNodes[2].classList.contains("oc-node-selected"),true);
moduleButtons[3].fire("click");
assert.equal(moduleTitle.textContent,"Extension primitives");
assert.match(moduleCount.textContent,/6 source-candidate packages/);
assert.equal(moduleGroups[3].classList.contains("oc-module-selected"),true);
extTabs[2].fire("click");
assert.match(extCode.textContent,/trusted plugin/);
assert.match(extNote.textContent,/reviewed/);
assert.equal(extTabs[2].getAttribute("aria-pressed"),"true");
ownershipTabs[1].fire("click");
assert.match(ownershipNote.textContent,/optional integrations/);
assert.equal(ownershipTabs[1].getAttribute("aria-pressed"),"true");
terminalTabs[1].fire("click");
assert.match(terminalCode.textContent,/pnpm dev/);
assert.equal(terminalTabs[1].getAttribute("aria-pressed"),"true");
exampleButtons[1].fire("click");
assert.equal(exampleTitle.textContent,"Content workflows");
assert.match(exampleCode.textContent,/posts.read/);
assert.equal(exampleButtons[1].getAttribute("aria-pressed"),"true");
assert.match(exampleCode.textContent,/label: 'Posts'/);
exampleButtons[0].fire("click");
assert.match(exampleCode.textContent,/contacts.read/);
assert.match(exampleCode.textContent,/label: 'Contacts'/);
exampleButtons[2].fire("click");
assert.match(exampleCode.textContent,/records.read/);
assert.match(exampleCode.textContent,/label: 'Records'/);
heroTabs[0].fire("click");
assert.match(heroCode.textContent,/label: 'Users'/);
engButtons[2].fire("click");
assert.equal(engTitle.textContent,"03 / Verify");
assert.match(engDesc.textContent,/real browser/);
assert.equal(engButtons[2].getAttribute("aria-pressed"),"true");
assert.equal(engButtons[2].parentElement.classList.contains("oc-engineering-active"),true);
assert.equal(faqItems.filter(item=>!item.hidden).length,5);
faqItems[0].open=true;faqItems[0].fire("toggle");
assert.equal(faqItems[0].open,true);
faqItems[3].open=true;faqItems[3].fire("toggle");
assert.equal(faqItems[0].open,false);
assert.equal(faqItems[3].open,true);
assert.equal(faqItems.filter(item=>!item.hidden).length,5);
finalScene.fire("pointermove",{clientX:80,clientY:20});
assert.equal(finalScene.style.getPropertyValue("--oc-pointer-x"),"80%");
assert.equal(finalScene.style.getPropertyValue("--oc-pointer-y"),"20%");
finalScene.fire("pointerleave");
assert.equal(finalScene.style.getPropertyValue("--oc-pointer-x"),"");
backTop.fire("click");
assert.equal(scrollArgs.top,0);
assert.equal(progress.style.transform,"scaleX(0.5)");
window.scrollY=400;windowHandlers.get("scroll")();
assert.equal(progress.style.transform,"scaleX(0.8)");
const reducedFinal=element();
const reducedDocument={querySelector:key=>key==="[data-oc-final]"?reducedFinal:null,querySelectorAll:()=>[],documentElement:{scrollHeight:1}};
const reducedWindow={matchMedia:()=>({matches:true})};
runInNewContext(source,{document:reducedDocument,window:reducedWindow,Array,Math,String,Number});
reducedFinal.fire("pointermove",{clientX:50,clientY:50});
assert.equal(reducedFinal.style.getPropertyValue("--oc-pointer-x"),"");
console.log("Landing product-tour tests passed (isolated DOM harness, not a browser).");
