import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
const source = readFileSync("site/assets/js/landing-story.js", "utf8");
function element(selectors={},all={}) {
  const attrs=new Map(), props=new Map(), classes=new Set();
  return {rect:{top:76,height:1700},textContent:"",
    querySelector:key=>selectors[key]??null,querySelectorAll:key=>all[key]??[],
    getBoundingClientRect(){return this.rect;},
    setAttribute:(k,v)=>attrs.set(k,v),getAttribute:k=>attrs.get(k)??null,removeAttribute:k=>attrs.delete(k),
    style:{setProperty:(k,v)=>props.set(k,v),getPropertyValue:k=>props.get(k)??"",removeProperty:k=>props.delete(k)},
    classList:{add:k=>classes.add(k),remove:k=>classes.delete(k),toggle:(k,v)=>v?classes.add(k):classes.delete(k),contains:k=>classes.has(k)}};
}
const rows=[element(),element(),element(),element()];
rows.forEach((r,i)=>r.rect={top:840+i*230,height:212});
const film=element({},{"[data-oc-field-row]":rows});
const document=element({"[data-oc-field-film]":film});document.body=element();
const observers=[],handlers=new Map(),frames=new Map();let next=1;
class IntersectionObserver{constructor(callback){this.callback=callback;observers.push(this);}observe(){}unobserve(){}disconnect(){this.disconnected=true;}}
const preference=()=>({matches:true,addEventListener(event,fn){this.change=fn;}});
const motion=preference(),desktop=preference();
const window={innerHeight:900,matchMedia:q=>q.includes("prefers-reduced")?motion:desktop,IntersectionObserver,
addEventListener:(k,v)=>handlers.set(k,v),removeEventListener:k=>handlers.delete(k),
requestAnimationFrame:fn=>{const id=next++;frames.set(id,fn);return id;},cancelAnimationFrame:id=>frames.delete(id)};
const flush=()=>{for(const [id,fn] of [...frames]){frames.delete(id);fn();}};
const show=observer=>{observer.callback(rows.map(target=>({target,isIntersecting:true})));flush();};
const scroll=top=>{rows.forEach((r,i)=>r.rect.top=top+i*230);handlers.get("scroll")();flush();};
const prop=(i,k)=>parseFloat(rows[i].style.getPropertyValue("--oc-field-"+k));
runInNewContext(source,{document,window,IntersectionObserver});
show(observers[0]);
assert.equal(prop(0,"progress"),0);
assert.equal(prop(0,"offset"),1);
assert.equal(prop(0,"shift"),24);
scroll(640);
assert.ok(prop(0,"progress")>0 && prop(0,"progress")<1);
assert.ok(prop(0,"offset")<1);
assert.equal(prop(1,"progress"),0);
scroll(400);
assert.equal(prop(0,"progress"),1);
assert.equal(prop(0,"offset"),0);
assert.equal(prop(0,"shift"),0);
assert.ok(prop(1,"progress")>0 && prop(1,"progress")<1);
scroll(0);
assert.equal(prop(0,"glow"),1);
assert.equal(prop(1,"glow"),1);
assert.ok(prop(2,"progress")>prop(3,"progress"));
scroll(840);
assert.equal(prop(0,"progress"),0);
assert.equal(prop(0,"shift"),24);
observers[0].callback(rows.map(target=>({target,isIntersecting:false})));handlers.get("scroll")();
assert.equal(frames.size,0);
desktop.matches=false;desktop.change();show(observers[2]);scroll(400);
assert.equal(prop(0,"offset"),0);
motion.matches=false;motion.change();
assert.equal(rows[0].style.getPropertyValue("--oc-field-offset"),"");
assert.equal(rows[3].style.getPropertyValue("--oc-field-shift"),"");
assert.equal(document.body.classList.contains("oc-motion"),false);
assert.equal(handlers.has("scroll"),false);
console.log("Field atlas motion tests passed (DOM harness, not a browser).");
