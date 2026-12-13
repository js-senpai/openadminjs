/* Progressive enhancement for the public landing only. */
(() => {
  const sample = document.querySelector("[data-oc-sample]");
  if (sample) {
    const controls = sample.querySelector(".oc-sample-controls");
    const input = sample.querySelector("input");
    const status = sample.querySelector("select");
    const reset = sample.querySelector("[data-oc-reset]");
    const count = sample.querySelector("[role=status]");
    const rows = Array.from(sample.querySelectorAll("tbody tr"));
    if (controls && input && status && reset && count) {
      const filter = () => {
        const query = input.value.trim().toLowerCase();
        let visible = 0;
        for (const row of rows) {
          const rowStatus = row.lastElementChild.textContent.trim().toLowerCase();
          row.hidden = !row.textContent.toLowerCase().includes(query) || (status.value !== "" && rowStatus !== status.value);
          if (!row.hidden) visible++;
        }
        count.textContent = visible + " of " + rows.length + " sample records" + (visible ? "" : " — no matches");
      };
      input.addEventListener("input", filter);
      status.addEventListener("change", filter);
      reset.addEventListener("click", () => { input.value = ""; status.value = ""; filter(); input.focus(); });
      controls.hidden = false;
    }
  }

  const policy = document.querySelector("[data-oc-policy]");
  if (policy) {
    const controls = policy.querySelector(".oc-policy-controls");
    const role = policy.querySelector("select");
    const read = policy.querySelector('[data-oc-permission="read"]');
    const update = policy.querySelector('[data-oc-permission="update"]');
    const note = policy.querySelector("[role=status]");
    if (controls && role && read && update && note) {
      const render = () => {
        const readable = role.value === "viewer" || role.value === "editor";
        const writable = role.value === "editor";
        for (const [element, allowed] of [[read, readable], [update, writable]]) {
          element.textContent = allowed ? "Allowed" : "Denied";
          element.classList.toggle("oc-denied", !allowed);
        }
        note.textContent = writable ? "Editor: read and update." : readable ? "Viewer: read only." : "Guest: no access.";
      };
      role.addEventListener("change", render);
      render();
      controls.hidden = false;
    }
  }
  const form = document.querySelector("[data-oc-form]");
  if (form) {
    const title = form.querySelector("input");
    const status = form.querySelector("select");
    const note = form.querySelector("[role=status]");
    if (title && status && note) {
      form.addEventListener("submit", event => {
        event.preventDefault();
        const value = title.value.trim();
        note.textContent = value ? "Preview: " + value + " · " + status.value + ". Nothing saved." : "Enter a non-empty title.";
      });
      form.hidden = false;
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
  const graphCanvas = graph?.querySelector(".oc-graph") ?? graph;
  const modules = document.querySelector("[data-oc-modules]");
  const moduleGroups = modules ? Array.from(modules.querySelectorAll("[data-oc-module]")) : [];
  const layers = story ? Array.from(story.querySelectorAll("[data-oc-layer]")) : [];
  const nodes = graph ? Array.from(graph.querySelectorAll(".oc-graph-node:not(.oc-graph-core)")) : [];
  const paths = graph ? Array.from(graph.querySelectorAll(".oc-graph-lines path")) : [];
  const steps = story ? Array.from(story.querySelectorAll("[data-oc-step]")) : [];
  const indicators = story ? Array.from(story.querySelectorAll("[data-oc-indicator]")) : [];
  const stageLabel = story?.querySelector("[data-oc-stage]");
  const engineering = document.querySelector("[data-oc-engineering]");
  const final = document.querySelector("[data-oc-final]");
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
    measure() { return steps.map(step => step.getBoundingClientRect()); },
    draw(rect, height, stepRects) {
      const enabled = desktop.matches;
      // Follow the actual step geometry, including wrapping copy and font-size changes.
      const centers = stepRects.map(step => step.top + step.height / 2);
      const marker = height * .55;
      let position = 0;
      if (centers.length === 3) {
        if (marker >= centers[2]) position = 2 + clamp((marker - centers[2]) / Math.max(1, stepRects[2].height / 2));
        else if (marker >= centers[1]) position = 1 + (marker - centers[1]) / Math.max(1, centers[2] - centers[1]);
        else position = clamp((marker - centers[0]) / Math.max(1, centers[1] - centers[0]));
      }
      const stage = Math.min(2, Math.floor(position));
      const progress = clamp((position + .5) / 3);
      story.style.setProperty("--oc-progress", String(enabled ? progress : 1));
      if (stageLabel) stageLabel.textContent = enabled ? "0" + (stage + 1) + " / 03" : "01—03";
      for (const [i, step] of steps.entries()) step.classList.toggle("oc-active-step", enabled && i === stage);
      for (const [i, indicator] of indicators.entries()) indicator.classList.toggle("oc-active-stage", enabled && i === stage);
      for (const [i, layer] of layers.entries()) {
        const phase = clamp(position + 1 - i);
        layer.style.setProperty("--oc-shift", ((1 - phase) * 22) + "px");
        layer.style.setProperty("--oc-scale", String(.96 + phase * .04));
        layer.style.setProperty("--oc-layer-border", phase >= .7 ? "var(--oc-lime)" : "#53645e");
      }
    }
  });
  if (graph) scenes.push({
    element: graphCanvas,
    draw(rect, height) {
      const progress = clamp((height * .95 - rect.top) / Math.max(1, Math.min(height * .8, rect.height)));
      for (const [i, path] of paths.entries()) {
        const phase = clamp(progress * 1.8 - i * .23);
        path.style.setProperty("--oc-path-offset", String(1 - phase));
      }
      for (const [i, node] of nodes.entries()) {
        const phase = clamp(progress * 2 - i * .25);
        node.style.setProperty("--oc-node-shift", ((1 - phase) * 18) + "px");
        node.style.setProperty("--oc-node-border", phase >= .8 ? "var(--oc-lime)" : "#53645e");
      }
    }
  });
  if (modules) scenes.push({
    element: modules,
    draw(rect, height) {
      const progress = clamp((height * .93 - rect.top) / Math.max(1, Math.min(height * .75, rect.height)));
      modules.style.setProperty("--oc-module-progress", String(progress));
      for (const [i, group] of moduleGroups.entries()) {
        const phase = clamp(progress * 2 - i * .28);
        group.style.setProperty("--oc-module-shift", ((1 - phase) * 18) + "px");
        group.style.setProperty("--oc-module-accent", String(phase));
      }
    }
  });
  if (engineering) scenes.push({
    element: engineering,
    draw(rect, height) {
      const progress = clamp((height * .85 - rect.top) / Math.max(1, rect.height + height * .15));
      engineering.style.setProperty("--oc-flow-progress", String(progress));
    }
  });
  if (final) scenes.push({
    element: final,
    draw(rect, height) {
      const progress = clamp((height - rect.top) / Math.max(1, rect.height));
      final.style.setProperty("--oc-final-progress", String(progress));
    }
  });
  const active = new Set();
  let observer;
  let revealObserver;
  let frame = null;
  const draw = () => {
    frame = null;
    const height = window.innerHeight;
    // Read geometry before writes to avoid interleaved layout work.
    const measurements = scenes.filter(scene => active.has(scene.element)).map(scene => [scene, scene.element.getBoundingClientRect(), scene.measure?.()]);
    for (const [scene, rect, detail] of measurements) scene.draw(rect, height, detail);
  };
  const schedule = () => {
    if (frame === null && active.size) frame = window.requestAnimationFrame(draw);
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
    for (const step of steps) step.classList.remove("oc-active-step");
    for (const indicator of indicators) indicator.classList.remove("oc-active-stage");
    if (stageLabel) stageLabel.textContent = "01—03";
    for (const element of [hero, story, graph, modules, engineering, final, ...layers, ...nodes, ...paths, ...moduleGroups]) {
      if (!element) continue;
      for (const prop of ["--oc-hero-code","--oc-hero-admin","--oc-hero-tilt","--oc-progress","--oc-shift","--oc-scale","--oc-layer-border","--oc-path-offset","--oc-node-shift","--oc-node-border","--oc-flow-progress","--oc-final-progress","--oc-module-progress","--oc-module-shift","--oc-module-accent"]) element.style.removeProperty(prop);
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
  desktop.addEventListener?.("change", start);
  start();
})();
