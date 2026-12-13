import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const source = readFileSync("site/assets/js/landing-story.js", "utf8");
function element(selectors = {}, all = {}) {
  const classes = new Set();
  const properties = new Map();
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
const featureCards = Array.from({ length: 3 }, () => element());
const features = element({}, { "[data-oc-feature]": featureCards });
const moduleGroups = Array.from({ length: 4 }, () => element());
const modules = element({}, { "[data-oc-module]": moduleGroups });
const hero = element(), final = element(), engineering = element(), body = element();
const document = element({ ".oc-hero": hero, "[data-oc-feature-scene]": features, "[data-oc-story]": story, "[data-oc-graph]": graph, "[data-oc-modules]": modules, "[data-oc-final]": final, "[data-oc-engineering]": engineering });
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
observers[0].callback([hero, features, story, graph, modules, final, engineering].map(target => ({ target, isIntersecting: true })));
flush();
assert.equal(stage.textContent, "01 / 03");
assert.equal(steps[0].classList.contains("oc-active-step"), true);
assert.ok(Number(edges[0].style.getPropertyValue("--oc-path-offset")) < Number(edges[3].style.getPropertyValue("--oc-path-offset")));
assert.ok(Number(moduleGroups[0].style.getPropertyValue("--oc-module-accent")) > Number(moduleGroups[3].style.getPropertyValue("--oc-module-accent")));
assert.ok(Number(signals[0].style.getPropertyValue("--oc-signal-opacity")) > 0);
assert.ok(Number(featureCards[0].style.getPropertyValue("--oc-card-phase")) > Number(featureCards[2].style.getPropertyValue("--oc-card-phase")));
assert.equal(hero.style.getPropertyValue("--oc-hero-depth"), "0px");
hero.rect.top = -300;
setStepTops(-20); handlers.get("scroll")(); handlers.get("scroll")();
assert.equal(frames.size, 1); flush();
assert.equal(stage.textContent, "02 / 03");
assert.ok(parseFloat(hero.style.getPropertyValue("--oc-hero-depth")) < 0);
assert.ok(Number(layers[1].style.getPropertyValue("--oc-layer-emphasis")) > Number(layers[0].style.getPropertyValue("--oc-layer-emphasis")));
setStepTops(-400); handlers.get("scroll")(); flush();
assert.equal(stage.textContent, "03 / 03");
assert.equal(indicators[2].classList.contains("oc-active-stage"), true);
setStepTops(350); handlers.get("scroll")(); flush();
assert.equal(stage.textContent, "01 / 03");
observers[0].callback([hero, features, story, graph, modules, final, engineering].map(target => ({ target, isIntersecting: false })));
handlers.get("scroll")();
assert.equal(frames.size, 0);
desktop.matches = false; desktop.change();
assert.equal(observers[0].disconnected, true);
observers[0].callback([{ target: hero, isIntersecting: true }]);
assert.equal(frames.size, 0);
observers[2].callback([{ target: story, isIntersecting: true }]); flush();
assert.equal(stage.textContent, "01—03");
assert.equal(story.style.getPropertyValue("--oc-progress"), "1");
motion.matches = false; motion.change();
assert.equal(body.classList.contains("oc-motion"), false);
assert.equal(handlers.has("scroll"), false);
assert.equal(edges[0].style.getPropertyValue("--oc-path-offset"), "");
assert.equal(modules.style.getPropertyValue("--oc-module-progress"), "");
assert.equal(signals[0].style.getPropertyValue("--oc-signal-opacity"), "");
assert.equal(featureCards[0].style.getPropertyValue("--oc-card-phase"), "");
assert.equal(hero.style.getPropertyValue("--oc-hero-depth"), "");
assert.equal(steps[0].classList.contains("oc-active-step"), false);
assert.equal(observers[2].disconnected, true);
console.log("Landing motion lifecycle tests passed (DOM harness, not a browser).");
