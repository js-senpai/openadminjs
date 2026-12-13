/* Interactive product-tour controls for the public landing page. */
(() => {
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const press = (items, selected, attribute) => items.forEach(item => item.setAttribute("aria-pressed", String(item.getAttribute(attribute) === selected)));

  const feedback = (element, delay = 0) => {
    if (!element?.animate || window.matchMedia?.("(prefers-reduced-motion: no-preference)")?.matches !== true) return;
    for (const animation of element.getAnimations?.() ?? []) if (animation.id === "oc-tour-feedback") animation.cancel();
    const animation = element.animate([{opacity:.7,transform:"translateY(8px)"},{opacity:1,transform:"translateY(0)"}],{duration:320,delay,easing:"cubic-bezier(.22,1,.36,1)"});
    animation.id = "oc-tour-feedback";
  };
  const hero = $("[data-oc-hero-demo]");
  if (hero) {
    const tabs = $$("[data-oc-hero-tab]", hero);
    const code = $("[data-oc-hero-code]", hero);
    const label = $("[data-oc-hero-status]", hero);
    const panels = $$("[data-oc-hero-panel]");
    const samples = {
      resource: ["RESOURCE CONTRACT", "export default defineResource({\n  name: 'users',\n  model: 'user',\n  fields: {\n    email: { type: 'email' },\n    name: { type: 'text' },\n  },\n  permissions: {\n    read: 'users.read'\n  }\n});"],
      fields: ["FIELD METADATA", "fields: {\n  email: { type: 'email' },\n  name: { type: 'text' },\n}"],
      access: ["ACCESS POLICY", "permissions: {\n  read: 'users.read'\n}"],
    };
    tabs.forEach(tab => tab.addEventListener("click", () => {
      const item = samples[tab.getAttribute("data-oc-hero-tab")];
      if (!item || !code || !label) return;
      code.textContent = item[1];
      label.textContent = item[0];
      const key = tab.getAttribute("data-oc-hero-tab");
      press(tabs, key, "data-oc-hero-tab");
      panels.forEach(panel => { panel.hidden = panel.getAttribute("data-oc-hero-panel") !== key; if (!panel.hidden) feedback(panel); });
      feedback(code);
    }));
  }

  const workflow = $("[data-oc-story]");
  if (workflow) {
    const buttons = $$("[data-oc-step-select]", workflow);
    const steps = $$("[data-oc-step]", workflow);
    const layers = $$("[data-oc-layer]", workflow);
    const indicators = $$("[data-oc-indicator]", workflow);
    const stage = $("[data-oc-stage]", workflow);
    const title = $("[data-oc-stage-title]", workflow);
    const description = $("[data-oc-stage-description]", workflow);
    const follow = $("[data-oc-follow-scroll]", workflow);
    follow?.addEventListener("click", () => {
      workflow.removeAttribute?.("data-oc-manual");
      buttons.forEach(button => button.setAttribute("aria-pressed", "false"));
      if (stage) stage.textContent = "01—03";
      follow.hidden = true;
      if (window.dispatchEvent && typeof Event === "function") window.dispatchEvent(new Event("scroll"));
    });
    const copy = [
      ["01 / DATA MODEL", "Start with the schema your application owns. Prisma models and migrations remain project-owned."],
      ["02 / RESOURCE CONTRACT", "Describe fields, validation, permissions and resource actions in one registered contract."],
      ["03 / ADMIN WORKSPACE", "Use resource metadata for tables and forms while the API enforces access policies."],
    ];
    buttons.forEach(button => button.addEventListener("click", () => {
      const index = Number(button.getAttribute("data-oc-step-select"));
      const item = copy[index];
      if (!item) return;
      workflow.setAttribute?.("data-oc-manual", "true");
      workflow.setAttribute?.("data-oc-stage-view", String(index));
      if (follow) follow.hidden = false;
      if (stage) stage.textContent = "FOCUS / 0" + (index + 1);
      if (title) title.textContent = item[0];
      if (description) description.textContent = item[1];
      press(buttons, String(index), "data-oc-step-select");
      steps.forEach((step, i) => step.classList.toggle("oc-active-step", i === index));
      indicators.forEach((indicator, i) => indicator.classList.toggle("oc-active-stage", i === index));
      layers.forEach((layer, i) => layer.style.setProperty("--oc-layer-emphasis", String(i === index ? 1 : .12)));
    }));
  }

  const architecture = $("[data-oc-architecture-inspector]");
  if (architecture) {
    const buttons = $$("[data-oc-architecture-select]");
    const nodes = $$("[data-oc-architecture-node]");
    const title = $("[data-oc-architecture-title]", architecture);
    const description = $("[data-oc-architecture-description]", architecture);
    const layers = {
      core: ["Shared resource contract", "Resource metadata is the common vocabulary connecting the administration experience and generic CRUD surface."],
      data: ["Prisma · project data", "Your application owns its Prisma schema and migration history. Resource definitions map to the models you choose."],
      api: ["NestJS · server API", "The API exposes resource operations and applies server-side policies. Hiding a UI control is not authorization."],
      ui: ["Next.js · admin client", "The admin client presents resource metadata as navigable tables, forms and related workflows."],
      extend: ["Trusted extension points", "Use resource hooks and deployment-time plugins for project-specific behavior; keep custom logic under your control."],
    };
    buttons.forEach(button => button.addEventListener("click", () => {
      const key = button.getAttribute("data-oc-architecture-select");
      const item = layers[key];
      if (!item) return;
      if (title) title.textContent = item[0];
      if (description) description.textContent = item[1];
      press(buttons, key, "data-oc-architecture-select");
      nodes.forEach(node => node.classList.toggle("oc-node-selected", node.getAttribute("data-oc-architecture-node") === key));
    }));
  }

  const requestStory = $("[data-oc-request-story]");
  if (requestStory) {
    const buttons = $$("[data-oc-request]", requestStory);
    const controls = $(".oc-request-controls", requestStory);
    const steps = $$("[data-oc-request-step]", requestStory);
    const outputs = ["policy","data","result","response","note"].map(key => $("[data-oc-request-" + key + "]", requestStory));
    buttons.forEach(button => button.addEventListener("click", () => {
      const key = button.getAttribute("data-oc-request");
      const denied = key === "denied";
      press(buttons, key, "data-oc-request");
      const values = denied ? ["Permission denied","Not reached","Reject request","403 · illustrative","The denied example stops before querying resource data."] : ["Permission granted","Query allowed","Return records","200 · illustrative","An allowed example reaches the data layer."];
      outputs.forEach((node,i) => { if (node) node.textContent = values[i] + (i === 4 ? " This is a conceptual illustration, not an API call." : ""); });
      steps.forEach((step,i) => { step.classList.toggle("oc-request-blocked",denied && i === 2);step.classList.toggle("oc-request-denied",denied && (i === 1 || i === 3));feedback(step,i*65); });
    }));
    if (controls) controls.hidden = false;
  }
  const moduleInspector = $("[data-oc-module-inspector]");
  if (moduleInspector) {
    const buttons = $$("[data-oc-module-select]");
    const groups = $$("[data-oc-module]");
    const title = $("[data-oc-module-title]", moduleInspector);
    const description = $("[data-oc-module-description]", moduleInspector);
    const count = $("[data-oc-module-packages]", moduleInspector);
    const info = {
      foundation: ["Foundation layer", "Resource contracts and shared primitives define the reusable vocabulary.", "2 source-candidate packages"],
      access: ["Access layer", "Authentication and permission policy packages are grouped separately from application-owned roles and data.", "2 source-candidate packages"],
      application: ["Application adapters", "NestJS, the admin client and Prisma integration connect the runtime to the chosen application stack.", "3 source-candidate packages"],
      extensions: ["Extension primitives", "Plugin SDK, storage, queue, notifications, mail and payments are optional integration areas.", "6 source-candidate packages"],
    };
    buttons.forEach(button => button.addEventListener("click", () => {
      const key = button.getAttribute("data-oc-module-select");
      const item = info[key];
      if (!item) return;
      if (title) title.textContent = item[0];
      if (description) description.textContent = item[1];
      if (count) count.textContent = item[2] + " · registry acceptance pending";
      press(buttons, key, "data-oc-module-select");
      groups.forEach(group => {
        const control = $("[data-oc-module-select]", group);
        group.classList.toggle("oc-module-selected", control?.getAttribute("data-oc-module-select") === key);
      });
    }));
  }

  const extension = $("[data-oc-extension]");
  if (extension) {
    const tabs = $$("[data-oc-extension-tab]", extension);
    const code = $("[data-oc-extension-code]", extension);
    const note = $("[data-oc-extension-note]", extension);
    const examples = {
      action: ["resource action → handler", "A resource action connects a domain operation to its handler."],
      hook: ["resource hook → project logic", "Resource hooks provide documented extension points for project-specific behavior."],
      plugin: ["trusted plugin → integration", "Plugins are trusted deployment-time extensions and should be reviewed before enabling."],
    };
    tabs.forEach(tab => tab.addEventListener("click", () => {
      const item = examples[tab.getAttribute("data-oc-extension-tab")];
      if (!item || !code || !note) return;
      code.textContent = item[0];
      note.textContent = item[1];
      press(tabs, tab.getAttribute("data-oc-extension-tab"), "data-oc-extension-tab");
    }));
  }

  const ownership = $("[data-oc-ownership]");
  if (ownership) {
    const tabs = $$("[data-oc-ownership-tab]", ownership);
    const note = $("[data-oc-ownership-note]", ownership);
    const copy = {
      project: "Own your application entry points, Prisma schema, resource registry and custom pages.",
      runtime: "Adopt the runtime packages and supported extension points that fit your application; optional integrations still need configuration and acceptance testing.",
    };
    tabs.forEach(tab => tab.addEventListener("click", () => {
      const key = tab.getAttribute("data-oc-ownership-tab");
      if (!copy[key]) return;
      if (note) note.textContent = copy[key];
      press(tabs, key, "data-oc-ownership-tab");
    }));
  }

  const terminal = $(".oc-terminal");
  if (terminal) {
    const tabs = $$("[data-oc-terminal-tab]", terminal);
    const code = $("[data-oc-terminal-code]", terminal);
    const commands = {
      create: "npx openadminjs create my-app\ncd my-app",
      run: "pnpm db:init\npnpm db:seed\npnpm dev",
    };
    tabs.forEach(tab => tab.addEventListener("click", () => {
      const key = tab.getAttribute("data-oc-terminal-tab");
      if (!commands[key] || !code) return;
      code.textContent = commands[key];
      press(tabs, key, "data-oc-terminal-tab");
    }));
  }

  const exampleInspector = $("[data-oc-example-inspector]");
  if (exampleInspector) {
    const buttons = $$("[data-oc-example-select]");
    const kind = $("[data-oc-example-kind]", exampleInspector);
    const title = $("[data-oc-example-title]", exampleInspector);
    const description = $("[data-oc-example-description]", exampleInspector);
    const code = $("[data-oc-example-code]", exampleInspector);
    const examples = {
      crm: ["CRM / RESOURCE EXAMPLE", "Customer operations", "Contacts and customer records with typed email and name fields.", "defineResource({\n  name: 'contacts',\n  model: 'contact',\n  fields: {\n    email: { type: 'email' },\n    name: { type: 'text' }\n  }\n})"],
      cms: ["CMS / RESOURCE EXAMPLE", "Content workflows", "Editorial posts with a title field and a read permission.", "defineResource({\n  name: 'posts',\n  model: 'post',\n  permissions: { read: 'posts.read' },\n  fields: { title: { type: 'text' } }\n})"],
      api: ["API / RESOURCE EXAMPLE", "Back-office systems", "A resource contract exposes metadata used by the generic CRUD API and admin client.", "defineResource({\n  name: 'records',\n  model: 'record',\n  fields: { title: { type: 'text' } }\n})"],
    };
    buttons.forEach(button => button.addEventListener("click", () => {
      const item = examples[button.getAttribute("data-oc-example-select")];
      if (!item) return;
      if (kind) kind.textContent = item[0];
      if (title) title.textContent = item[1];
      if (description) description.textContent = item[2];
      if (code) code.textContent = item[3];
      press(buttons, button.getAttribute("data-oc-example-select"), "data-oc-example-select");
    }));
  }

  const engineering = $("[data-oc-engineering-inspector]");
  if (engineering) {
    const buttons = $$("[data-oc-engineering-select]");
    const title = $("[data-oc-engineering-title]", engineering);
    const description = $("[data-oc-engineering-description]", engineering);
    const checkpoints = {
      specify: ["01 / Specify", "Write the behavior, constraints, non-goals and acceptance criteria before changing code."],
      implement: ["02 / Implement", "Make a bounded change, keep application-owned logic in the project and review the resulting diff."],
      verify: ["03 / Verify", "Run focused tests, inspect authorization boundaries and confirm the final behavior in a real browser."],
    };
    buttons.forEach(button => button.addEventListener("click", () => {
      const item = checkpoints[button.getAttribute("data-oc-engineering-select")];
      if (!item) return;
      if (title) title.textContent = item[0];
      if (description) description.textContent = item[1];
      press(buttons, button.getAttribute("data-oc-engineering-select"), "data-oc-engineering-select");
      buttons.forEach(other => other.parentElement?.classList.toggle("oc-engineering-active", other === button));
    }));
  }

  const faq = $("[data-oc-faq-list]");
  if (faq) {
    const search = $("[data-oc-faq-search]");
    const count = $("[data-oc-faq-count]");
    const items = $$("details", faq);
    const filter = () => {
      const query = (search?.value ?? "").trim().toLowerCase();
      let visible = 0;
      items.forEach(item => {
        const match = item.textContent.toLowerCase().includes(query);
        item.hidden = !match;
        if (!match) item.open = false;
        if (match) visible++;
      });
      if (count) count.textContent = visible + " of " + items.length + " answers";
    };
    search?.addEventListener("input", filter);
    items.forEach(item => item.addEventListener("toggle", () => {
      if (item.open) items.forEach(other => { if (other !== item) other.open = false; });
    }));
  }

  const finalScene = $("[data-oc-final]");
  const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;
  if (finalScene && !reduceMotion) {
    finalScene.addEventListener("pointermove", event => {
      if (window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) return;
      const rect = finalScene.getBoundingClientRect();
      const x = Math.max(0, Math.min(1, (event.clientX - rect.left) / Math.max(1, rect.width)));
      const y = Math.max(0, Math.min(1, (event.clientY - rect.top) / Math.max(1, rect.height)));
      finalScene.style.setProperty("--oc-pointer-x", (x * 100) + "%");
      finalScene.style.setProperty("--oc-pointer-y", (y * 100) + "%");
    });
    finalScene.addEventListener("pointerleave", () => {
      finalScene.style.removeProperty("--oc-pointer-x");
      finalScene.style.removeProperty("--oc-pointer-y");
    });
  }

  const backTop = $("[data-oc-back-top]");
  backTop?.addEventListener("click", () => {
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    window.scrollTo?.({ top: 0, behavior: reduced ? "auto" : "smooth" });
  });

  document.body?.classList.add("oc-tour-ready");
  const progress = $("[data-oc-scroll-progress]");
  const updateProgress = () => {
    if (!progress) return;
    const maximum = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    progress.style.transform = "scaleX(" + Math.max(0, Math.min(1, (window.scrollY || 0) / maximum)) + ")";
  };
  if (progress && window.addEventListener) {
    window.addEventListener("scroll", updateProgress, { passive: true });
    window.addEventListener("resize", updateProgress, { passive: true });
    updateProgress();
  }
})();
