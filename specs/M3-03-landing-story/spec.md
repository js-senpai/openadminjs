# M3-03 — Open Core landing storytelling

## Problem
The public landing has a static resource illustration and short feature summaries. Developers need to understand the resource workflow, product boundaries, extension points and ownership before opening the documentation.

## Scope and non-goals
Enhance only the English public landing, retaining Open Core design tokens, logo, canonical URL, existing anchors, documentation and release caveats. No runtime, dependencies, hosted demo, registry publication or deployment changes.

## Acceptance criteria
- AC-01: Existing metadata, anchors, brand and release caveat remain; new workflow, architecture, showcase, engineering and FAQ sections link to documented features.
- AC-02: Desktop scroll scenes progressively assemble resource layers and connect architecture modules; content stays readable without JavaScript, on narrow screens and with reduced motion.
- AC-03: See AC-20 for the current scroll-driven field presentation; prior editable and pinned mock implementations are superseded.
- AC-04: Landing-only assets are local, no animation dependency is introduced; scroll updates are frame-batched and inactive scenes are skipped. No unrelated pages are changed.

- AC-05: See AC-20 for the current scroll-driven field presentation; prior editable and pinned mock implementations are superseded.
- AC-06: Scroll scenes provide stage indicators, staggered connection drawing, engineering progress and final composition; hidden controls are usable only after JavaScript initialization.

- AC-07: Display the thirteen documented V2 candidate packages, clearly separate project-owned code and disclose incomplete registry acceptance and read-only assistant boundaries.
- AC-08: Scroll stages follow measured step positions; breakpoint and reduced-motion changes reset animation state, and offscreen scenes schedule no frames. Persist lifecycle regression coverage in site:check.

- AC-09: Premium landing adds coordinated hero depth, scroll-driven feature graphics, pipeline emphasis, architecture signal paths and use-case visuals, with static reduced-motion fallback. Old observer callbacks must not restart motion after teardown.

## Risks
The illustrations do not establish runtime behavior or security guarantees. Browser acceptance is required before production deployment.


- AC-10: Each major landing block exposes a meaningful, keyboard-accessible interaction (code tabs, workflow step selection, architecture/module inspectors, extension/ownership toggles, quickstart tabs, example preview, engineering checkpoints and FAQ search). Scroll progress and pointer response are progressive enhancements; all claims remain illustrative where appropriate.

- AC-11: Progressive reveal coverage includes quickstart, architecture/runtime groups, examples, engineering inspector, FAQ items and final CTA. Pointer parallax is disabled when reduced motion is preferred; CSS transitions and hover transforms are removed in that mode.

- AC-12: Present a single cinematic desktop resource stage at a time with manual focus lock and explicit return to scroll; synchronize hero code with its illustrative UI and provide a local allowed/denied request journey. Respect reduced motion and keep static content usable.

- AC-13: Implement the selected Precision visual direction with a shared brand mark, generated flow artwork, readable interactive product previews, responsive motion in all twelve chapters, and searchable, collapsible documentation navigation with a section-aware table of contents. Preserve every existing documentation ID, release caveats and reduced-motion behavior.

- AC-14: Desktop hero is a pinned, reversible scroll film. Luminous SVG trace and moving pulse follow the green ribbon, with synchronized schema/core/workspace highlights and phase readout. Architecture stack lights from data to UI; mobile and reduced-motion paths do not pin content.

- AC-15: Restore the original OpenAdminJS mark and favicon across public landing and documentation while preserving the Precision motion scenes.

- AC-16: Render active hero artwork as resolution-independent vector geometry aligned with the animated signal; preserve crisp connector strokes and original brand. No low-resolution raster background is loaded.

- AC-17: Every landing chapter has a distinct adoption or product-learning purpose. Remove redundant FAQ search and retain five keyboard-accessible disclosures. Match illustrative contracts to documented required properties and separate published CLI from V2 evaluation.

- AC-18: Replace the fragmented showcase with one coherent Posts presentation. The original editable mock is superseded by AC-19.

- AC-19: See AC-20 for the current scroll-driven field presentation; prior editable and pinned mock implementations are superseded.

- AC-20: Replace the repeated admin mock with a readable editorial field atlas using documented text, select, relation and image fields, source-linked examples and reversible measured SVG signal motion. No pinned section, mock controls, hidden essential text or new dependency. Protect canonical metadata, JSON-LD, existing documentation IDs, sitemap, crawler access and LLM documentation links with reproducible source checks.
