# Acceptance evidence

- Base: 4676da1ffb622b07f172b2804490b01f0c474078
- Branch: `design/open-core-scroll-story`
- Source inspection and static assertions performed during authoring.
- `pnpm site:check`: NOT RUN (repository is not mounted in shell).
- Desktop/mobile browser, keyboard, no-JS and reduced-motion tests: NOT RUN.
- Superdesign CLI: blocked by npm registry DNS failure.
- No new dependencies or deployment.

Before merge, test at 320, 768, 1024 and 1440px; scroll forward/backward; toggle reduced motion while open; disable JS; verify sample filtering/reset/empty state and all links; inspect layout shift, overflow and scroll performance. All examples are illustrative.

Second pass: source checks confirmed unique IDs and all documentation targets. Added Node VM DOM-harness tests for text/status/reset, viewer/editor/guest and safe form preview; execution pending CI. Actual browser acceptance remains NOT RUN (GitHub DNS inaccessible from shell).

Third pass: CI on prior head 01cd0e763eaf408f5219c5102992a08b2d0d0790 passed (run 49114172818). Cloudflare preview for that head returned HTTP 404 in TinyFish. New-head browser and Lighthouse acceptance remain NOT RUN. No deployment or hosting changes.

Fourth pass: previous head 547fb7c CI passed; Cloudflare preview 9c0c7c71 deployed successfully and TinyFish confirmed new sections. Superdesign CLI blocked by npm DNS; Cloudflare Browser Run script first returned 422 and then 429. Source-based design review only; real visual and performance acceptance pending.


Fifth pass: source-level product-tour interactions implemented across all major blocks. Isolated DOM regression harness added for 11 interaction families; browser acceptance is still required after preview deployment. Superdesign CLI preflight timed out in this session; design changes were authored directly in repository source while preserving the current Open Core identity.


Accessibility refinement: reduced-motion CSS and JS fallbacks added; reveal coverage extended to remaining sections. The product-tour regression test now verifies pointer parallax is disabled when reduced motion is requested.

Motion-design pass reconciled with concurrent accessibility commit c16b2a0. Isolated JS execution: 26 motion and 45 product-tour assertions passed; static acceptance passed. Actual browser and performance acceptance of this combined revision still required. No new dependencies.

Precision source implementation: static acceptance passed; isolated assertions {"motion":29,"tour":45,"interactions":17} passed. All 87 pre-existing documentation IDs preserved, 28 landing documentation link targets checked. Actual browser and Lighthouse acceptance pending.

Signal film: 45 motion lifecycle assertions passed in isolated JavaScript, including pinned midpoint/end, reverse and teardown. Browser screenshots and performance acceptance pending.

Original mark restoration: all active PNG concept-mark references replaced by the original SVG geometry and favicon. Signal-film source unchanged; static acceptance checked. Visual preview pending.

Graphics fidelity review: previous preview inspected via lossless desktop PNG and mobile DPR2 PNG. Identified upscaled 640px background and excessive bloom. Vector replacement and independent sharp strokes checked by static acceptance. New-preview screenshot acceptance pending.

Content audit: all 12 chapters reviewed against the current documentation. Removed redundant FAQ search (not the meaningful sample-table filter), corrected required resource properties and sample data, clarified CLI/source channels, narrowed use cases to their illustrated contracts, and retained motion. 53 product-tour assertions passed in an isolated JS harness; static acceptance passed. Browser verification pending.

Unified showcase replaces disconnected cards with a single local Posts workspace. Isolated JS checks: {"workspace":28,"tour":48} passed; static acceptance passed. Real browser acceptance pending. No dependencies or backend changes.

AC-19 owner-requested replacement: removed editable mock controls and state; product film uses three illustrative screens, smooth reversible crossfades, active stage and static fallback. Isolated JS assertions: {"productFilm":28,"motion":45,"tour":48} passed; static acceptance passed. Actual browser visual acceptance pending.

AC-20: 21 isolated field-atlas motion assertions and 164 discoverability assertions passed. Public production and previous design preview extraction succeeded, robots/sitemap/llms accessible; original raw release-status URL and canonical alternative reachable. All baseline metadata and IDs preserved. Adds six verified llms anchors and updates sitemap lastmod. This is a source regression audit; Search Console, rankings, CWV and new preview visual acceptance remain unverified.
