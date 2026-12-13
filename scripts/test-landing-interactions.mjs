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
const stage=element(),header=element(),readout=element(),steps=[element(),element(),element()];
stage.rect.height=824;header.rect.height=76;
const product=element({"[data-oc-product-stage]":stage,"[data-oc-product-readout]":readout},{"[data-oc-product-step]":steps});
const document=element({"[data-oc-product-film]":product,".oc-header":header});document.body=element();
const observers=[],handlers=new Map(),frames=new Map();let next=1;
class IntersectionObserver{constructor(callback){this.callback=callback;observers.push(this);}observe(){}unobserve(){}disconnect(){this.disconnected=true;}}
const preference=()=>({matches:true,addEventListener(event,fn){this.change=fn;}});
const motion=preference(),desktop=preference();
const window={innerHeight:900,matchMedia:q=>q.includes("prefers-reduced")?motion:desktop,IntersectionObserver,
addEventListener:(k,v)=>handlers.set(k,v),removeEventListener:k=>handlers.delete(k),
requestAnimationFrame:fn=>{const id=next++;frames.set(id,fn);return id;},cancelAnimationFrame:id=>frames.delete(id)};
const flush=()=>{for(const [id,fn] of [...frames]){frames.delete(id);fn();}};
const show=observer=>{observer.callback([{target:product,isIntersecting:true}]);flush();};
const scroll=p=>{product.rect.top=76-p*(1700-824);handlers.get("scroll")();flush();};
const prop=k=>Number(product.style.getPropertyValue("--oc-product-"+k));
runInNewContext(source,{document,window,IntersectionObserver});
show(observers[0]);
assert.equal(product.getAttribute("data-oc-product-state"),"0");
assert.equal(readout.textContent,"01 / 03");
assert.equal(prop("list"),1);
assert.equal(prop("edit"),0);
assert.equal(prop("access"),0);
assert.equal(steps[0].classList.contains("oc-product-current"),true);
scroll(.325);
assert.ok(Math.abs(prop("list")-.5)<1e-8);
assert.ok(Math.abs(prop("edit")-.5)<1e-8);
scroll(.5);
assert.equal(product.getAttribute("data-oc-product-state"),"1");
assert.equal(prop("edit"),1);
assert.equal(steps[1].classList.contains("oc-product-current"),true);
scroll(.675);
assert.ok(Math.abs(prop("edit")-.5)<1e-8);
assert.ok(Math.abs(prop("access")-.5)<1e-8);
scroll(1);
assert.equal(prop("progress"),1);
assert.equal(prop("access"),1);
assert.equal(product.getAttribute("data-oc-product-state"),"2");
assert.equal(readout.textContent,"03 / 03");
scroll(0);
assert.equal(prop("list"),1);
assert.equal(product.getAttribute("data-oc-product-state"),"0");
assert.equal(steps[2].classList.contains("oc-product-current"),false);
observers[0].callback([{target:product,isIntersecting:false}]);handlers.get("scroll")();
assert.equal(frames.size,0);
desktop.matches=false;desktop.change();show(observers[2]);
assert.equal(product.getAttribute("data-oc-product-state"),null);
assert.equal(product.style.getPropertyValue("--oc-product-progress"),"");
assert.equal(readout.textContent,"01 — 03");
desktop.matches=true;desktop.change();show(observers[4]);scroll(.5);
motion.matches=false;motion.change();
assert.equal(product.getAttribute("data-oc-product-state"),null);
assert.equal(product.style.getPropertyValue("--oc-product-edit"),"");
assert.equal(document.body.classList.contains("oc-motion"),false);
assert.equal(handlers.has("scroll"),false);
console.log("Product film scroll tests passed (DOM harness, not a browser).");
