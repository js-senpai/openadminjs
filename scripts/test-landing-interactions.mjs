import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
const source = readFileSync("site/assets/js/landing-story.js", "utf8");
function element(textContent="") {
  const handlers=new Map(), attrs=new Map(), classes=new Set();
  return {textContent,value:"",hidden:true,disabled:false,focused:false,
    addEventListener:(key,fn)=>handlers.set(key,fn),fire:(key,event={})=>handlers.get(key)?.(event),
    setAttribute:(k,v)=>attrs.set(k,v),getAttribute:k=>attrs.get(k),
    classList:{toggle:(k,v)=>v?classes.add(k):classes.delete(k),contains:k=>classes.has(k)},
    focus(){this.focused=true;}};
}
const search=element(),filter=element(),role=element(),count=element(),selected=element(),mode=element(),form=element(),title=element(),status=element(),save=element(),note=element(),reset=element(),fallback=element(),control=element();
role.value="editor";
const records=[["Product update","Published"],["Release notes","Draft"],["Getting started","Published"]].map(([name,state])=>{
  const row=element(),button=element(name),badge=element(state),staticTitle=element(name);
  row.querySelector=key=>({"[data-oc-record-title]":button,"[data-oc-record-status]":badge,"[data-oc-record-static]":staticTitle}[key]);
  return {row,button,badge,staticTitle};
});
const nodes={"search":search,"filter":filter,"role":role,"count":count,"selected":selected,"mode":mode,"form":form,"title":title,"status":status,"save":save,"note":note,"reset":reset,"static":fallback};
const workspace={querySelector:key=>nodes[key.slice('[data-oc-workspace-'.length,-1)],querySelectorAll:key=>key==="[data-oc-record]"?records.map(x=>x.row):key==="[data-oc-workspace-controls]"?[control]:[]};
const document={querySelector:key=>key==="[data-oc-workspace]"?workspace:null};
runInNewContext(source,{document,window:{}});
assert.equal(control.hidden,false);
assert.equal(records[0].button.hidden,false);
assert.equal(records[0].staticTitle.hidden,true);
assert.equal(selected.textContent,"Product update");
assert.equal(count.textContent,"3 of 3 sample posts");
search.value="release";search.fire("input");
assert.equal(selected.textContent,"Release notes");
assert.equal(records[0].row.hidden,true);
assert.equal(records[1].row.hidden,false);
filter.value="Published";filter.fire("change");
assert.equal(form.hidden,true);
assert.match(count.textContent,/no matches/);
reset.fire("click");
assert.equal(search.focused,true);
assert.equal(form.hidden,false);
records[1].button.fire("click");
assert.equal(title.value,"Release notes");
assert.equal(records[1].button.getAttribute("aria-pressed"),"true");
role.value="viewer";role.fire("change");
assert.equal(save.disabled,true);
assert.equal(title.disabled,true);
title.value="Blocked change";form.fire("submit",{preventDefault(){}});
assert.equal(records[1].button.textContent,"Release notes");
role.value="editor";role.fire("change");
assert.equal(save.disabled,false);
title.value="   ";form.fire("submit",{preventDefault(){}});
assert.match(note.textContent,/1 and 80/);
title.value="<script>local</script>";status.value="Published";
let prevented=false;form.fire("submit",{preventDefault(){prevented=true;}});
assert.equal(prevented,true);
assert.equal(records[1].button.textContent,"<script>local</script>");
assert.equal(records[1].badge.textContent,"Published");
assert.equal(records[1].badge.classList.contains("oc-workspace-draft"),false);
assert.match(note.textContent,/No server request/);
filter.value="Draft";filter.fire("change");
assert.equal(form.hidden,true);
reset.fire("click");
assert.equal(records[1].button.textContent,"Release notes");
assert.equal(records[1].badge.textContent,"Draft");
assert.equal(count.textContent,"3 of 3 sample posts");
console.log("Unified workspace interaction tests passed (DOM harness, not a browser).");
