/* Progressive enhancement for the public landing only. */
(() => {
  // One connected local workspace, not disconnected feature widgets.
  const workspace = document.querySelector("[data-oc-workspace]");
  if (workspace) {
    const $ = selector => workspace.querySelector(selector);
    const $$ = selector => Array.from(workspace.querySelectorAll(selector));
    const search = $("[data-oc-workspace-search]");
    const filter = $("[data-oc-workspace-filter]");
    const role = $("[data-oc-workspace-role]");
    const count = $("[data-oc-workspace-count]");
    const selectedTitle = $("[data-oc-workspace-selected]");
    const mode = $("[data-oc-workspace-mode]");
    const form = $("[data-oc-workspace-form]");
    const title = $("[data-oc-workspace-title]");
    const status = $("[data-oc-workspace-status]");
    const save = $("[data-oc-workspace-save]");
    const note = $("[data-oc-workspace-note]");
    const reset = $("[data-oc-workspace-reset]");
    const initial = $$("[data-oc-record]").map(row => {
      const button = row.querySelector("[data-oc-record-title]");
      const badge = row.querySelector("[data-oc-record-status]");
      const fallback = row.querySelector("[data-oc-record-static]");
      return { row, button, badge, fallback, title: button.textContent, status: badge.textContent };
    });
    if (initial.length && [search,filter,role,count,selectedTitle,mode,form,title,status,save,note,reset].every(Boolean)) {
      let records = initial.map(record => ({...record}));
      let selected = records[0];
      const animate = element => {
        if (!element?.animate || window.matchMedia?.("(prefers-reduced-motion: no-preference)")?.matches !== true) return;
        for (const animation of element.getAnimations?.() ?? []) if (animation.id === "oc-workspace-feedback") animation.cancel();
        const animation = element.animate([{opacity:.65,transform:"translateY(7px)"},{opacity:1,transform:"translateY(0)"}],{duration:260,easing:"cubic-bezier(.22,1,.36,1)"});
        animation.id = "oc-workspace-feedback";
      };
      const render = (message = "", syncForm = true) => {
        const query = search.value.trim().toLowerCase();
        const visible = records.filter(record => (record.title+" "+record.status).toLowerCase().includes(query) && (!filter.value || record.status === filter.value));
        if (!visible.includes(selected)) { selected = visible[0] ?? null; syncForm = true; }
        for (const record of records) {
          record.row.hidden = !visible.includes(record);
          record.button.textContent = record.title;
          record.button.setAttribute("aria-pressed", String(record === selected));
          record.row.classList.toggle("oc-record-selected", record === selected);
          record.badge.textContent = record.status;
          record.badge.classList.toggle("oc-workspace-draft",record.status === "Draft");
        }
        const editable = role.value === "editor" && selected !== null;
        count.textContent = visible.length + " of " + records.length + " sample posts" + (visible.length ? "" : " — no matches");
        mode.textContent = role.value === "editor" ? "Editor" : "Read only";
        selectedTitle.textContent = selected?.title ?? "No matching posts";
        form.hidden = !selected;
        title.disabled = !editable;
        status.disabled = !editable;
        save.disabled = !editable;
        if (selected && syncForm) { title.value = selected.title; status.value = selected.status; }
        note.textContent = message || (!selected ? "Change the filters to select a post." : editable ? "Edit the sample and save to update this local list." : "Viewer can read records but cannot edit them.");
      };
      initial.forEach((record,i) => record.button.addEventListener("click", () => { selected = records[i]; render(); animate(form); }));
      search.addEventListener("input", () => render());
      filter.addEventListener("change", () => render());
      role.addEventListener("change", () => { render(); animate(mode); });
      form.addEventListener("submit", event => {
        event.preventDefault();
        if (!selected || role.value !== "editor") return;
        const value = title.value.trim();
        if (!value || value.length > 80) { note.textContent = "Enter a title between 1 and 80 characters."; return; }
        if (!["Draft","Published"].includes(status.value)) return;
        selected.title = value; selected.status = status.value;
        render("Sample saved locally. No server request was made.");
        animate(selected?.row); animate(note);
      });
      reset.addEventListener("click", () => {
        records = initial.map(record => ({...record})); selected = records[0];
        search.value = ""; filter.value = ""; role.value = "editor";
        render("Demo reset. All sample records restored."); search.focus();
      });
      for (const item of $$("[data-oc-workspace-controls]")) item.hidden = false;
      for (const record of initial) { record.button.hidden = false; record.fallback.hidden = true; }
      const fallback = $("[data-oc-workspace-static]"); if (fallback) fallback.hidden = true;
      reset.hidden = false;
      render();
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
