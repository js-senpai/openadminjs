import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const source = readFileSync("site/assets/js/landing-story.js", "utf8");
function element(selectors = {}, all = {}) {
  const classes = new Set();
  const properties = new Map();
  const attributes = new Map();
  return {
    rect: { top: 700, height: 1200 }, textContent: "",
    classList: {
      add: name => classes.add(name), remove: name => classes.delete(name),
      toggle: (name, on) => on ? classes.add(name) : classes.delete(name),
      contains: name => classes.has(name),
    },
    style: {
      setProperty: (name, value) => properties.set(name, value),
      removeProperty: name => properties.delete(name),
      getPropertyValue: name => properties.get(name) ?? "",
    },
    setAttribute: (key, value) => attributes.set(key, String(value)),
    getAttribute: key => attributes.get(key) ?? null,
    removeAttribute: key => attributes.delete(key),
    querySelector: selector => selectors[selector] ?? null,
    querySelectorAll: selector => all[selector] ?? [],
    getBoundingClientRect() { return this.rect; },
  };
}
const steps = Array.from({ length: 3 }, () => element());
const layers = Array.from({ length: 3 }, () => element());
const indicators = Array.from({ length: 3 }, () => element());
const stage = element();
const story = element({ "[data-oc-stage]": stage }, {
  "[data-oc-step]": steps, "[data-oc-layer]": layers, "[data-oc-indicator]": indicators,
});
const nodes = Array.from({ length: 4 }, () => element());
const edges = Array.from({ length: 4 }, () => element());
const signals = Array.from({ length: 4 }, () => element());
const graph = element({}, { ".oc-graph-node:not(.oc-graph-core)": nodes, ".oc-graph-lines > g:first-child path": edges, ".oc-graph-signals path": signals });
const moduleGroups = Array.from({ length: 4 }, () => element());
const modules = element({}, { "[data-oc-module]": moduleGroups });
const heroStage = element(), header = element(), energyStack = element();
header.rect = { top: 0, height: 76 };
heroStage.rect = { top: 76, height: 824 };
const hero = element({ "[data-oc-hero-stage]": heroStage }), final = element(), engineering = element(), body = element();
hero.rect = { top: 76, height: 1584 };
const chapter = element();
const document = element({ ".oc-hero": hero, ".oc-header": header, "[data-oc-energy-stack]": energyStack, "[data-oc-story]": story, "[data-oc-graph]": graph, "[data-oc-modules]": modules, "[data-oc-final]": final, "[data-oc-engineering]": engineering }, { "[data-oc-chapter]": [chapter] });
document.body = body;
const handlers = new Map(), frames = new Map(), observers = [];
let nextFrame = 1;
class IntersectionObserver {
  constructor(callback) { this.callback = callback; observers.push(this); }
  observe() {}
  unobserve() {}
  disconnect() { this.disconnected = true; }
}
const preference = () => ({ matches: true, addEventListener(event, callback) { this.change = callback; } });
const motion = preference(), desktop = preference();
const window = {
  innerHeight: 900, matchMedia: query => query.includes("prefers-reduced") ? motion : desktop,
  IntersectionObserver, addEventListener: (event, callback) => handlers.set(event, callback),
  removeEventListener: event => handlers.delete(event),
  requestAnimationFrame: callback => { const id = nextFrame++; frames.set(id, callback); return id; },
  cancelAnimationFrame: id => frames.delete(id),
};
const flush = () => { for (const [id, callback] of [...frames]) { frames.delete(id); callback(); } };
const setStepTops = top => steps.forEach((step, i) => { step.rect = { top: top + i * 330, height: 300 }; });
setStepTops(350);
runInNewContext(source, { document, window, IntersectionObserver });
assert.equal(body.classList.contains("oc-motion"), true);
assert.equal(frames.size, 0);
observers[0].callback([hero, energyStack, story, graph, modules, final, engineering, chapter].map(target => ({ target, isIntersecting: true })));
flush();
assert.equal(stage.textContent, "01 / 03");
assert.equal(hero.getAttribute("data-oc-energy-stage"), "0");
assert.equal(Number(hero.style.getPropertyValue("--oc-energy-film")), 0);
const initialEnergy = Number(hero.style.getPropertyValue("--oc-energy-progress"));
hero.rect.top = -304;
handlers.get("scroll")(); flush();
assert.equal(Number(hero.style.getPropertyValue("--oc-energy-film")), .5);
assert.equal(hero.getAttribute("data-oc-energy-stage"), "1");
assert.equal(Number(hero.style.getPropertyValue("--oc-energy-core")), 1);
assert.ok(Number(hero.style.getPropertyValue("--oc-energy-progress")) > initialEnergy);
hero.rect.top = -684;
energyStack.rect.top = 0;
handlers.get("scroll")(); flush();
assert.equal(hero.getAttribute("data-oc-energy-stage"), "2");
assert.equal(Number(hero.style.getPropertyValue("--oc-energy-film")), 1);
assert.equal(Number(hero.style.getPropertyValue("--oc-energy-offset")), 0);
assert.equal(Number(hero.style.getPropertyValue("--oc-energy-workspace")), 1);
assert.equal(Number(energyStack.style.getPropertyValue("--oc-stack-ui")), 1);
hero.rect.top = 76;
handlers.get("scroll")(); flush();
assert.equal(hero.getAttribute("data-oc-energy-stage"), "0");
assert.equal(Number(hero.style.getPropertyValue("--oc-energy-progress")), initialEnergy);
assert.ok(Number(chapter.style.getPropertyValue("--oc-chapter-progress")) > 0);
const firstChapterProgress = Number(chapter.style.getPropertyValue("--oc-chapter-progress"));
chapter.rect.top = 50;
handlers.get("scroll")(); flush();
assert.ok(Number(chapter.style.getPropertyValue("--oc-chapter-progress")) > firstChapterProgress);
assert.equal(steps[0].classList.contains("oc-active-step"), true);
assert.ok(Number(edges[0].style.getPropertyValue("--oc-path-offset")) < Number(edges[3].style.getPropertyValue("--oc-path-offset")));
assert.ok(Number(signals[0].style.getPropertyValue("--oc-signal-opacity")) > 0);
assert.ok(Number(moduleGroups[0].style.getPropertyValue("--oc-module-accent")) > Number(moduleGroups[3].style.getPropertyValue("--oc-module-accent")));
setStepTops(-20); handlers.get("scroll")(); handlers.get("scroll")();
assert.equal(frames.size, 1); flush();
assert.equal(stage.textContent, "02 / 03");
assert.equal(story.getAttribute("data-oc-stage-view"), "1");
story.setAttribute("data-oc-manual", "true");
setStepTops(-400); handlers.get("scroll")(); flush();
assert.equal(stage.textContent, "02 / 03");
assert.equal(story.getAttribute("data-oc-stage-view"), "1");
story.removeAttribute("data-oc-manual");
setStepTops(-400); handlers.get("scroll")(); flush();
assert.equal(stage.textContent, "03 / 03");
assert.equal(indicators[2].classList.contains("oc-active-stage"), true);
setStepTops(350); handlers.get("scroll")(); flush();
assert.equal(stage.textContent, "01 / 03");
observers[0].callback([hero, energyStack, story, graph, modules, final, engineering, chapter].map(target => ({ target, isIntersecting: false })));
handlers.get("scroll")();
assert.equal(frames.size, 0);
desktop.matches = false; desktop.change();
assert.equal(observers[0].disconnected, true);
observers[2].callback([{ target: story, isIntersecting: true }]); flush();
assert.equal(stage.textContent, "01—03");
assert.equal(story.style.getPropertyValue("--oc-progress"), "1");
motion.matches = false; motion.change();
assert.equal(body.classList.contains("oc-motion"), false);
assert.equal(handlers.has("scroll"), false);
assert.equal(edges[0].style.getPropertyValue("--oc-path-offset"), "");
assert.equal(signals[0].style.getPropertyValue("--oc-signal-opacity"), "");
assert.equal(modules.style.getPropertyValue("--oc-module-progress"), "");
assert.equal(chapter.style.getPropertyValue("--oc-chapter-progress"), "");
assert.equal(hero.style.getPropertyValue("--oc-energy-progress"), "");
assert.equal(hero.getAttribute("data-oc-energy-stage"), null);
assert.equal(energyStack.style.getPropertyValue("--oc-stack-energy"), "");
assert.equal(steps[0].classList.contains("oc-active-step"), false);
assert.equal(observers[2].disconnected, true);
console.log("Landing motion lifecycle tests passed (DOM harness, not a browser).");
