import { existsSync, readFileSync } from "node:fs";

const required = ["site/index.html", "site/assets/css/styles.css", "site/assets/js/main.js"];

const missing = required.filter((file) => !existsSync(file));
if (missing.length) {
  console.error(`Static site check failed. Missing:\n${missing.map((file) => `- ${file}`).join("\n")}`);
  process.exit(1);
}

const index = readFileSync("site/index.html", "utf8");
if (!index.includes("OpenAdminJS") || !index.includes("./assets/css/styles.css")) {
  console.error("Static site check failed. Landing page must reference OpenAdminJS and styles.");
  process.exit(1);
}

console.log("Static site check passed.");

const landingCss = readFileSync("site/assets/css/landing-story.css", "utf8");
const landingJs = readFileSync("site/assets/js/landing-story.js", "utf8");
const landingTour = readFileSync("site/assets/js/landing-tour.js", "utf8");
const landingTourCss = readFileSync("site/assets/css/landing-tour.css", "utf8");
const docs = readFileSync("site/docs.html", "utf8");
const ids = [...index.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
const requiredIds = ["features", "workflow", "architecture", "modules", "showcase", "examples", "engineering", "faq"];
const anchors = [...index.matchAll(/href="\.\/docs#([^"]+)"/g)].map(match => match[1]);
const checks = [
  [requiredIds.every(id => ids.includes(id)), "Landing sections and existing anchors"],
  [new Set(ids).size === ids.length, "Unique landing IDs"],
  [anchors.every(id => docs.includes('id="' + id + '"')), "Documentation anchor targets"],
  [index.includes('href="https://openadminjs.pages.dev/"') && index.includes("google-site-verification") && index.includes("llms.txt"), "SEO metadata retained"],
  [index.includes("Stable V2 CLI 0.3.0 and runtime 0.2.0 are published and registry-tested") && index.includes("plus npm and Yarn on SQLite") && !index.includes("Stable V2 is still pending") && index.includes("not a running OpenAdminJS deployment"), "Honest release and preview boundaries"],
  [index.includes('href="./assets/css/landing-story.css"') && index.includes('src="./assets/js/landing-story.js" defer'), "Local motion assets"],
  [landingCss.includes("prefers-reduced-motion:reduce") && landingCss.includes("max-width:640px") && landingCss.includes("position:sticky"), "Motion and responsive CSS"],
  [landingJs.includes("requestAnimationFrame") && landingJs.includes("IntersectionObserver") && landingJs.includes("cancelAnimationFrame"), "Frame-batched motion lifecycle"],
  [index.includes("data-oc-stage") && index.includes("data-oc-indicator") && index.includes("data-oc-final") && landingJs.includes("--oc-flow-progress"), "Enhanced scroll scenes"],
  [index.includes("data-oc-field-film") && landingJs.includes("--oc-field-offset"), "Scroll-driven field presentation"],
];
checks.push([[...index.matchAll(/<code>@openadminjs\/([a-z-]+)<\/code>/g)].length === 13 && index.includes("Registry acceptance passed") && index.includes("read-only and disabled by default"), "V2 stable package map and assistant boundaries"]);
checks.push([index.includes("oc-hero-orbit") && index.includes("oc-graph-signals") && index.includes("data-oc-feature-scene") && index.includes("data-oc-examples") && landingJs.includes("currentGeneration !== generation"), "Premium scroll compositions and stale callback guard"]);
checks.push([index.includes('href="./assets/css/landing-tour.css"') && index.includes('src="./assets/js/landing-tour.js" defer'), "Interactive tour assets"]);
checks.push([["data-oc-hero-tab","data-oc-step-select","data-oc-architecture-select","data-oc-module-select","data-oc-field-film","data-oc-field-row","data-oc-terminal-tab","data-oc-example-select","data-oc-engineering-select","data-oc-back-top"].every(key => index.includes(key)) && landingJs.includes("[data-oc-stage-title]"), "Interactive controls across all landing blocks"]);
checks.push([index.includes('aria-live="polite"') && index.includes('role="group"') && index.includes("data-oc-scroll-progress"), "Accessible interactive status and progress controls"]);
checks.push([index.includes('data-oc-reveal') && landingTourCss.includes('prefers-reduced-motion:reduce') && landingTour.includes('!reduceMotion'), "Extended reveal coverage and reduced-motion interaction fallback"]);
checks.push([index.includes("data-oc-hero-panel") && index.includes("data-oc-follow-scroll") && index.includes("data-oc-request-story") && landingJs.includes("data-oc-manual"), "Product motion narrative and manual scroll lock"]);
checks.push([index.includes("precision-flow.svg") && index.includes("openadmin-mark.svg") && index.includes("precision.css") && docs.includes("openadmin-mark.svg") && docs.includes("precision.css") && index.includes("favicon.svg") && docs.includes("favicon.svg") && !index.includes("precision-mark.png") && !docs.includes("precision-mark.png"), "Original OpenAdminJS brand with Precision artwork"]);
checks.push([[...index.matchAll(/<section\b/g)].length === [...index.matchAll(/data-oc-chapter="/g)].length && landingJs.includes("--oc-chapter-progress"), "Every landing section has motion coverage"]);
checks.push([docs.includes("oc-docs-nav-groups") && docs.includes("data-docs-clear") && docs.includes("data-oc-doc-breadcrumb"), "Documentation navigation and search controls"]);
const precisionCss = readFileSync("site/assets/css/precision.css", "utf8");
checks.push([index.includes("data-oc-hero-stage") && index.includes("oc-energy-ribbon") && index.includes("data-oc-energy-stack") && precisionCss.includes("stroke-dashoffset:var(--oc-energy-offset)") && precisionCss.includes("position:sticky;top:76px") && landingJs.includes("rect.height - detail.stage.height"), "Scroll-scrubbed signal film and real pinned travel"]);
const vectorArt = readFileSync("site/assets/brand/precision-flow.svg", "utf8");
checks.push([vectorArt.includes('viewBox="0 0 1648 928"') && !/<image\b|data:image\//i.test(vectorArt) && !index.includes("precision-flow.webp") && index.includes("precision-flow.svg") && precisionCss.includes("vector-effect:non-scaling-stroke"), "Resolution-independent Precision graphics"]);
const faqMarkup = index.slice(index.indexOf('<section id="faq"'),index.indexOf('<section class="oc-final"'));
checks.push([!faqMarkup.includes('type="search"') && !landingTour.includes("data-oc-faq-search") && [...faqMarkup.matchAll(/<details\b/g)].length === 5, "Short native FAQ without redundant search"]);
checks.push([index.includes("V2 / stable guide") && index.includes("label: 'Users'") && index.includes('label: "Posts"') && index.includes("contacts.read") && landingTour.includes("records.read"), "Documented contract requirements and separate release paths"]);
const showcase = index.slice(index.indexOf('<section id="showcase"'),index.indexOf('<section class="oc-dark-band" id="quickstart"'));
checks.push([showcase.includes("data-oc-field-film") && [...showcase.matchAll(/data-oc-field-row="/g)].length === 4 && !/<(?:input|select|button|form)\b/i.test(showcase) && showcase.includes("not a running OpenAdminJS deployment") && precisionCss.includes("stroke-dashoffset:var(--oc-field-offset)"), "Four field examples without mock controls"]);
const failures = checks.filter(([passed]) => !passed).map(([, label]) => label);
if (failures.length) {
  console.error("Landing acceptance failed: " + failures.join(", "));
  process.exit(1);
}
console.log("Landing static acceptance passed (browser tests still required).");

await import("./test-landing-interactions.mjs");

await import("./test-landing-product-tour.mjs");

await import("./test-landing-motion.mjs");

await import("./test-site-discoverability.mjs");
