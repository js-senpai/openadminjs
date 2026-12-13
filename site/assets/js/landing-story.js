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
  const paths = graph ? Array.from(graph.querySelectorAll(".oc-graph-lines > g:first-child path")) : [];
  const signals = graph ? Array.from(graph.querySelectorAll(".oc-graph-signals path")) : [];
  const features = document.querySelector("[data-oc-feature-scene]");
  const featureCards = features ? Array.from(features.querySelectorAll("[data-oc-feature]")) : [];
  const bento = document.querySelector("[data-oc-bento]");
  const bentoCards = bento ? Array.from(bento.querySelectorAll(".oc-bento-card")) : [];
  const examples = document.querySelector("[data-oc-examples]");
  const exampleCards = examples ? Array.from(examples.querySelectorAll("[data-oc-example]")) : [];
  const steps = story ? Array.from(story.querySelectorAll("[data-oc-step]")) : [];
  const indicators = story ? Array.from(story.querySelectorAll("[data-oc-indicator]")) : [];
  const stageLabel = story?.querySelector("[data-oc-stage]");
  const stageTitle = story?.querySelector("[data-oc-stage-title]");
  const stageDescription = story?.querySelector("[data-oc-stage-description]");
  const engineering = document.querySelector("[data-oc-engineering]");
  const final = document.querySelector("[data-oc-final]");
  const heroStage = hero?.querySelector("[data-oc-hero-stage]");
  const header = document.querySelector(".oc-header");
  const energyStack = document.querySelector("[data-oc-energy-stack]");
  if (hero) scenes.push({
    element: hero,
    measure() { return { stage: heroStage?.getBoundingClientRect(), header: header?.getBoundingClientRect() }; },
    draw(rect, height, detail) {
      const pin = desktop.matches && detail?.stage && rect.height > detail.stage.height + 1;
      const start = detail?.header?.height ?? 0;
      const progress = clamp(pin ? (start - rect.top) / Math.max(1, rect.height - detail.stage.height) : -rect.top / Math.max(1, rect.height));
      const energy = progress === 1 ? 1 : .09 + .91 * progress;
      const schema = clamp(1 - progress * 3);
      const core = clamp(1 - Math.abs(progress - .5) * 3);
      const workspace = progress === 1 ? 1 : clamp((progress - .55) / .45);
      const values = {"progress":energy,"offset":1-energy,"tail":.12-energy,"head":.018-energy,"schema":schema,"core":core,"workspace":workspace,"film":progress};
      for (const [key,value] of Object.entries(values)) hero.style.setProperty("--oc-energy-" + key, String(value));
      hero.setAttribute?.("data-oc-energy-stage", String(Math.min(2, Math.floor(progress * 3))));
      if (!desktop.matches) return;
      hero.style.setProperty("--oc-hero-code", (progress * -26) + "px");
      hero.style.setProperty("--oc-hero-admin", (progress * 36) + "px");
      hero.style.setProperty("--oc-hero-tilt", (progress * -5) + "deg");
      hero.style.setProperty("--oc-hero-depth", (progress * -42) + "px");
      hero.style.setProperty("--oc-hero-admin-depth", (progress * 24) + "px");
      hero.style.setProperty("--oc-hero-orbit", String(progress * 26) + "deg");
      hero.style.setProperty("--oc-hero-trace", String(.4 * progress));
    }
  });
  if (energyStack) scenes.push({
    element: energyStack,
    draw(rect, height) {
      const progress = clamp((height * .92 - rect.top) / Math.max(1, Math.min(height * .7, rect.height)));
      const values = {energy:progress,offset:1-progress,head:.06-progress,data:clamp(progress*3),core:clamp(progress*3-1),ui:clamp(progress*3-2),separation:(35+72*progress)+"px"};
      for (const [key,value] of Object.entries(values)) energyStack.style.setProperty("--oc-stack-" + key, String(value));
    }
  });
  if (story) scenes.push({
    element: story,
    measure() { return steps.map(step => step.getBoundingClientRect()); },
    draw(rect, height, stepRects) {
      const enabled = desktop.matches;
      if (story.getAttribute?.("data-oc-manual") === "true") return;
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
      story.setAttribute?.("data-oc-stage-view", String(stage));
      story.style.setProperty("--oc-progress", String(enabled ? progress : 1));
      story.style.setProperty("--oc-scan-progress", String(enabled ? clamp(position / 3) : 1));
      if (stageLabel) stageLabel.textContent = enabled ? "0" + (stage + 1) + " / 03" : "01—03";
      if (stageTitle) stageTitle.textContent = ["01 / DATA MODEL","02 / RESOURCE CONTRACT","03 / ADMIN WORKSPACE"][stage];
      if (stageDescription) stageDescription.textContent = ["Start with the schema your application owns. Prisma models and migrations remain project-owned.","Describe fields, validation, permissions and resource actions in one registered contract.","Use resource metadata for tables and forms while the API enforces access policies."][stage];
      for (const [i, step] of steps.entries()) step.classList.toggle("oc-active-step", enabled && i === stage);
      for (const [i, indicator] of indicators.entries()) indicator.classList.toggle("oc-active-stage", enabled && i === stage);
      for (const [i, layer] of layers.entries()) {
        const phase = clamp(position + 1 - i);
        layer.style.setProperty("--oc-shift", ((1 - phase) * 22) + "px");
        layer.style.setProperty("--oc-scale", String(.96 + phase * .04));
        layer.style.setProperty("--oc-layer-border", phase >= .7 ? "var(--oc-lime)" : "#53645e");
        layer.style.setProperty("--oc-layer-emphasis", String(enabled ? 1 - clamp(Math.abs(position - i)) : 0));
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
        const signal = signals[i];
        if (signal) {
          signal.style.setProperty("--oc-signal-offset", String(1 - phase));
          signal.style.setProperty("--oc-signal-opacity", String(Math.sin(phase * Math.PI)));
        }
      }
      graph.style.setProperty("--oc-orbit-turn", (progress * 48) + "deg");
      graph.style.setProperty("--oc-core-glow", String(progress));
      for (const [i, node] of nodes.entries()) {
        const phase = clamp(progress * 2 - i * .25);
        node.style.setProperty("--oc-node-shift", ((1 - phase) * 18) + "px");
        node.style.setProperty("--oc-node-border", phase >= .8 ? "var(--oc-lime)" : "#53645e");
      }
    }
  });
  // Motion is scoped to each visible composition, with geometry reads batched.
  for (const [element, cards] of [[features, featureCards], [bento, bentoCards], [examples, exampleCards]]) {
    if (!element) continue;
    scenes.push({
      element,
      measure() { return cards.map(card => card.getBoundingClientRect()); },
      draw(rect, height, cardRects) {
        for (const [i, card] of cards.entries()) {
          const cardRect = cardRects[i];
          const stagger = desktop.matches ? (i % 3) * .07 : 0;
          const phase = clamp((height * (.96 - stagger) - cardRect.top) / Math.max(1, Math.min(height * .62, cardRect.height)));
          card.style.setProperty("--oc-card-phase", String(phase));
          card.style.setProperty("--oc-card-drift", ((1 - phase) * 24) + "px");
          card.style.setProperty("--oc-card-angle", ((1 - phase) * (i % 2 ? 2 : -2)) + "deg");
        }
      }
    });
  }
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
  // Every chapter has its own visual treatment; reuse the existing frame scheduler.
  const chapters = Array.from(document.querySelectorAll("[data-oc-chapter]"));
  for (const element of chapters) scenes.push({ element, draw(rect, height) {
    const progress = clamp((height * .92 - rect.top) / Math.max(1, Math.min(rect.height, height * .8)));
    const drift = (1 - progress) * 36;
    element.style.setProperty("--oc-chapter-progress", String(progress));
    element.style.setProperty("--oc-chapter-drift", drift + "px");
    element.style.setProperty("--oc-chapter-spread", ((1 - progress) * 46) + "px");
    element.style.setProperty("--oc-chapter-depth", (progress * -28) + "px");
  }});
  const active = new Set();
  let observer;
  let revealObserver;
  let frame = null;
  let generation = 0;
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
    generation++;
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
    if (story?.getAttribute?.("data-oc-manual") !== "true") {
      story?.removeAttribute?.("data-oc-stage-view");
      if (stageLabel) stageLabel.textContent = "01—03";
    }
    hero?.removeAttribute?.("data-oc-energy-stage");
    for (const element of [hero, energyStack, story, graph, modules, engineering, final, ...chapters, ...layers, ...nodes, ...paths, ...signals, ...moduleGroups, ...featureCards, ...bentoCards, ...exampleCards]) {
      if (!element) continue;
      for (const prop of ["--oc-hero-code","--oc-hero-admin","--oc-hero-tilt","--oc-progress","--oc-shift","--oc-scale","--oc-layer-border","--oc-path-offset","--oc-node-shift","--oc-node-border","--oc-flow-progress","--oc-final-progress","--oc-module-progress","--oc-module-shift","--oc-module-accent","--oc-hero-depth","--oc-hero-admin-depth","--oc-hero-orbit","--oc-hero-trace","--oc-scan-progress","--oc-layer-emphasis","--oc-signal-offset","--oc-signal-opacity","--oc-orbit-turn","--oc-core-glow","--oc-card-phase","--oc-card-drift","--oc-card-angle","--oc-chapter-progress","--oc-chapter-drift","--oc-chapter-spread","--oc-chapter-depth","--oc-energy-progress","--oc-energy-offset","--oc-energy-tail","--oc-energy-head","--oc-energy-schema","--oc-energy-core","--oc-energy-workspace","--oc-energy-film","--oc-stack-energy","--oc-stack-offset","--oc-stack-head","--oc-stack-data","--oc-stack-core","--oc-stack-ui","--oc-stack-separation"]) element.style.removeProperty(prop);
    }
  };
  const start = () => {
    stop();
    if (!motion.matches) return;
    document.body.classList.add("oc-motion");
    const currentGeneration = generation;
    observer = new IntersectionObserver(entries => {
      if (currentGeneration !== generation) return;
      for (const entry of entries) {
        if (entry.isIntersecting) active.add(entry.target);
        else active.delete(entry.target);
      }
      schedule();
    }, { rootMargin: "80px 0px" });
    for (const scene of scenes) observer.observe(scene.element);
    revealObserver = new IntersectionObserver(entries => {
      if (currentGeneration !== generation) return;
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
