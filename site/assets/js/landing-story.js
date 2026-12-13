/* Progressive enhancement for the public landing only. */
(() => {
  const sample = document.querySelector("[data-oc-sample]");
  if (sample) {
    const controls = sample.querySelector(".oc-sample-controls");
    const input = sample.querySelector("input");
    const reset = sample.querySelector("[data-oc-reset]");
    const count = sample.querySelector("[role=status]");
    const rows = Array.from(sample.querySelectorAll("tbody tr"));
    if (controls && input && reset && count) {
      const filter = () => {
        const query = input.value.trim().toLowerCase();
        let visible = 0;
        for (const row of rows) {
          row.hidden = !row.textContent.toLowerCase().includes(query);
          if (!row.hidden) visible++;
        }
        count.textContent = visible + " of " + rows.length + " sample records" + (visible ? "" : " — no matches");
      };
      input.addEventListener("input", filter);
      reset.addEventListener("click", () => { input.value = ""; filter(); input.focus(); });
      controls.hidden = false;
    }
  }

  if (!window.matchMedia || !window.IntersectionObserver) return;
  const motion = window.matchMedia("(prefers-reduced-motion: no-preference)");
  const desktop = window.matchMedia("(min-width: 1000px) and (min-height: 760px)");
  const clamp = value => Math.max(0, Math.min(1, value));
  const scenes = [];
  const hero = document.querySelector(".oc-hero");
  const story = document.querySelector("[data-oc-story]");
  const graph = document.querySelector("[data-oc-graph]");
  const layers = story ? Array.from(story.querySelectorAll("[data-oc-layer]")) : [];
  const nodes = graph ? Array.from(graph.querySelectorAll(".oc-graph-node:not(.oc-graph-core)")) : [];
  if (hero) scenes.push({
    element: hero,
    draw(rect, height) {
      if (!desktop.matches) return;
      const progress = clamp(-rect.top / Math.max(1, rect.height));
      hero.style.setProperty("--oc-hero-code", (progress * -26) + "px");
      hero.style.setProperty("--oc-hero-admin", (progress * 36) + "px");
      hero.style.setProperty("--oc-hero-tilt", (progress * -3) + "deg");
    }
  });
  if (story) scenes.push({
    element: story,
    draw(rect, height) {
      const progress = clamp((height * .76 - rect.top) / Math.max(1, rect.height - height * .25));
      story.style.setProperty("--oc-progress", String(desktop.matches ? progress : 1));
      for (const [i, layer] of layers.entries()) {
        const phase = clamp(progress * 3 - i);
        layer.style.setProperty("--oc-shift", ((1 - phase) * 16) + "px");
        layer.style.setProperty("--oc-scale", String(.96 + phase * .04));
        layer.style.setProperty("--oc-layer-border", phase >= .7 ? "var(--oc-lime)" : "#53645e");
      }
    }
  });
  if (graph) scenes.push({
    element: graph,
    draw(rect, height) {
      const progress = clamp((height * .95 - rect.top) / Math.max(1, Math.min(height * .8, rect.height)));
      graph.style.setProperty("--oc-path-offset", String(1 - progress));
      for (const [i, node] of nodes.entries()) {
        const phase = clamp(progress * 2 - i * .25);
        node.style.setProperty("--oc-node-shift", ((1 - phase) * 18) + "px");
        node.style.setProperty("--oc-node-border", phase >= .8 ? "var(--oc-lime)" : "#53645e");
      }
    }
  });
  let active = new Set();
  let observer;
  let revealObserver;
  let frame = null;
  const draw = () => {
    frame = null;
    const height = window.innerHeight;
    // Read geometry before writes to avoid interleaved layout work.
    const measurements = scenes.filter(scene => active.has(scene.element)).map(scene => [scene, scene.element.getBoundingClientRect()]);
    for (const [scene, rect] of measurements) scene.draw(rect, height);
  };
  const schedule = () => {
    if (frame === null) frame = window.requestAnimationFrame(draw);
  };
  const stop = () => {
    observer?.disconnect();
    revealObserver?.disconnect();
    window.removeEventListener("scroll", schedule);
    window.removeEventListener("resize", schedule);
    if (frame !== null) window.cancelAnimationFrame(frame);
    frame = null;
    active.clear();
    document.body.classList.remove("oc-motion");
    for (const element of [hero, story, graph, ...layers, ...nodes]) {
      if (!element) continue;
      for (const prop of ["--oc-hero-code","--oc-hero-admin","--oc-hero-tilt","--oc-progress","--oc-shift","--oc-scale","--oc-layer-border","--oc-path-offset","--oc-node-shift","--oc-node-border"]) element.style.removeProperty(prop);
    }
  };
  const start = () => {
    stop();
    if (!motion.matches) return;
    document.body.classList.add("oc-motion");
    observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) active.add(entry.target);
        else active.delete(entry.target);
      }
      schedule();
    }, { rootMargin: "80px 0px" });
    for (const scene of scenes) observer.observe(scene.element);
    revealObserver = new IntersectionObserver(entries => {
      for (const entry of entries) if (entry.isIntersecting) {
        entry.target.classList.add("oc-entered");
        revealObserver.unobserve(entry.target);
      }
    }, { threshold: .15 });
    for (const item of document.querySelectorAll("[data-oc-reveal]:not(.oc-entered)")) revealObserver.observe(item);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
  };
  motion.addEventListener?.("change", start);
  start();
})();
