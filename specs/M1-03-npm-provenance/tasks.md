# Tasks

- [x] Identify stale package metadata and update it.
- [x] Add portable regression and document the incident.
- [x] Map requirements to existing release gates and the new regression.
- [x] Full ordinary CI on canonical archive guard (1e9413c): 15/15 jobs passed, run 49126413032. Release-only gates still pending.
- [ ] Owner verifies npm trusted publisher bindings.
- [ ] Verify fresh registry preflight, then approved runtime-first publication and public consumer acceptance.

- [x] Add a fail-closed canonical repository guard for actual packed candidate metadata and portable/archive regressions.
- [x] Archive fixture suite and ordinary candidate matrix passed at 1e9413c (not release-only acceptance).

- [x] Add dependency-aware post-publication integrity observation and race regressions (isolated JS red/green: 7/12 then 12/12 tests).
- [x] Integrate sequencing fix after the previous full matrix completed.
- [x] Add explicit direct/staged publishing toolchain gates and portable regressions.
- [ ] Exact-head ordinary CI for combined patch; then authorized release-only validation.

- [x] Reproduce delayed public registry visibility after resource RC3 publication; prepare bounded read-only backoff (isolated JS: 15/15 tests, 97 assertions).
- [ ] Review and integrate this tooling-only follow-up after the current RC3 exact-source publication and acceptance. Real Node/CI not run on follow-up.

## RC3 CLI audit recovery — 2026-12-16

- [x] Runtime publication run 49591287515 succeeded (13 matching immutable public versions). CLI run 49793578793 blocked by clean audit; no CLI publication.
- [x] Recover diagnostic identities from existing engineering baseline run 49797546201, artifact 16997019626: GHSA-rfgr-cjwv-66j6, semver 6.3.1 and 7.7.4 in prod/dev. Registry metadata confirms patches 6.3.2 and 7.8.6, no new runtime dependencies; existing 7.8.6 lock resolution matches npm integrity.
- [x] Exact-blob Node 22.16.0 diagnostic regression: old implementation 4/5, fixed implementation 5/5 before newline-fixture refinement. Consolidate spec into canonical M1-03 after changed-path policy failure.
- [x] Prepare minimal version-scoped overrides, parent-specific Yarn resolutions, lockfile update and scaffold policy assertions. Lockfile edited against registry metadata; frozen install, real audit, Vitest and exact-head CI NOT RUN on this patch.
- [ ] Verify both workspace/scaffold release audits clean; ensure 13 immutable public runtime SHA-512 matches. Ordinary CI on prior diagnostic head also observed external packages.microsoft.com apt 403 during browser dependency installation; investigate only if persistent, do not bypass browser checks.
- [ ] Owner-approved integration and CLI publication, then public registry acceptance. No stable promotion.

## RC3 exact-head evidence and Chromium runner recovery

- [x] Head 4a36d3c4: workspace frozen install and clean prod/dev audits (49798351751), SDD checks (49798351874), CodeQL diagnostics (49798351833), ordinary checks, all three DB integrations and legacy migrations passed in CI 49798351792. SQLite external archive preflight reports 13 exact runtime matches, CLI missing, collisionCheckPassed=true, cliPublication=publish. Release-only generated scaffold audits and full installed acceptance remain pending.
- [x] Reproduced intermittent external Microsoft Noble feed HTTP 403 during pinned Playwright install. Prepare runner-only exclusive-source isolation; keep signed Ubuntu APT sources and all browser checks. Local Node 22.16.0 fixture tests 4/4 passed, no real runner changes tested locally.
- [ ] Verify exact-head CI and release-only audits, then owner-approved integration and publication. No stable promotion.

## RC3 closed — 2026-12-16

- [x] PR #60 merged to main 2e615bc4 after ordinary CI 49799521392 (15/15).
- [x] Exact main release validation and CLI publication 49801375326 (16/16), provenance 4436158710; seven workspace/scaffold prod/dev pairs clean.
- [x] Public registry acceptance 49804606794, artifact 17004372857, all 14 exact identities and three pnpm installed browser providers passed. npm/Yarn generation passed. CLI next 0.3.0-rc.3; latest 0.2.1 unchanged.
- [ ] Stable release: see docs/stable-release-readiness.md. Do not infer owner-side trust settings from public metadata; successful publication confirms working authorization at the time, not all external controls.

- [x] Stable readiness draft documentation records RC3 acceptance, proposed target versions and outstanding manager/owner gates. Updated stale site assertions to reflect actual release state; full site:check and CI pending.

- [x] Prepare targeted RC3 npm/Yarn public SQLite probe, fail-closed lock/audit fixture tests and manager-aware existing browser harness. Exact historical release reference separate from draft checkout. No execution evidence yet; CI required. Suspected npm sequential workspace start issue must be reproduced, not bypassed.

- [x] Published RC3 diagnostic 49807358940: npm and Yarn lock integrity, install, both audit scopes and SQLite setup passed. npm build passed; /login readiness timeout; artifact 17004499761 runtime.log confirms sequential npm start executed API only. Yarn Next.js /404 prerender failed with null useContext; React duplication not yet demonstrated. Prepare concurrent npm launcher and Yarn React/ReactDOM 19.2.5 alignment candidate. Local Linux Node 22.16.0 launcher fixture: both workspaces started, child failure exit 7 propagated; Windows NOT RUN. Exact source candidate diagnostics and CI pending. No publication.

- [x] Source CLI compatibility probe 49826406102 on 7dd861ba: both npm and Yarn installed SQLite HTTP/browser passed, clean prod/all audits, React/ReactDOM same instance 19.2.5; artifact 17014201294. Draft CI and agent policy passed. Historical published CLI RC3 unchanged.
- [x] Prepare coordinated stable source manifest versions and register lock/launcher regressions in mandatory release test list. No dependency changes; full exact-head CI, stable archive builds, collision preflight and fresh public manager/provider acceptance NOT RUN. No publication.

- [x] Stable manifest draft CI 49829243233 and agent policy 49829243203 passed at 14d273b5; expensive full matrices intentionally deferred.
- [x] Extend main-only full public acceptance to run both npm/Yarn SQLite with verified published CLI and exact reference, retain manager evidence and make partial profiles explicit. Disable historical RC3 push probe. New integration NOT RUN until stable packages are published. Full ordinary PR CI pending; no publication or merge.

- [x] Full PR CI 49840021371 at 19d3b2df: 82/83 release tests passed; one read-only workflow assertion matched the prefix of `npm published` probe arguments. Runtime archives, CLI archive, Node 22.15/22/24 and three legacy migration jobs passed; six installed integrations still running at inspection. Engineering baseline 49840021409, agent policy 49840021356 and runtime security diagnostics 49840021475 passed. Correct command-token guard and add explicit positive/negative fixtures; exact workflow regex red/green and seven forbidden examples checked in JS. Full Node suite and new exact-head CI pending. No production behavior, permission, version or archive policy change.

- [x] Owner authorized stable merge/publication; PR #61 merged to main be2c1f97. Main CI 49843032674 15/15 and release-only runtime validation 49843151814 15/15 passed. Publish job 153585409723 used `next` rather than intended `latest`; resource 0.2.0 acknowledged, public observation expired without another write. Original runtime ZIP 17021111510 SHA-256 matches runner log; resource SHA-512 matches public registry, tags latest=0.0.0-stage and next=0.2.0. Core 0.2.0 absent. Do not republish resource. Owner must correct tag using authorized npm session and restore prior RC3 next; verify all tags and exact archives before CLI.
- [x] Main acceptance workflow failed registration (49843027797, no jobs). Reproduced YAML parser rejection of unquoted `Full acceptance:` description with PyYAML; quoting fixes the minimal fragment. Add exact-line regression, no permission/product changes. Full workflow registration, exact-head CI and public five-profile run NOT RUN.

- [x] PR #62 merged at 688eec2316082df092f135b4c7d506c76c11bbab; owner corrected resource latest/next. Main CI 49850855566, runtime publication 49851047460 and CLI publication 49864551884 succeeded. All 14 exact stable versions match and latest tags are stable, next retains RC3. No duplicate writes after acknowledged delayed metadata.
- [x] AC-15/AC-17: exact-head full public acceptance 49866305375/job 153672543725, reference 49864551884, artifact 17035110620; all five installed profiles passed (pnpm SQLite/PostgreSQL/MySQL; npm/Yarn SQLite), 14/14 integrity, actual HTTP/browser tests. Historical first attempt failed closed on delayed CLI metadata; retry succeeded. Stable technical gates complete within documented scope.
- [ ] Review documentation-only closeout branch and site/agent CI. No new package publication, GitHub Release or manual deployment; separate owner approval for merge and release/deployment. Windows full install, npm/Yarn non-SQLite and live optional integration acceptance NOT RUN.

- [x] Closeout PR #63 head 12cef72b: changed-path checks failed on Linux and Windows (49872641832) because site regression scripts require the same-spec spec.md and acceptance.json updates. Align AC-11 with actual stable acceptance and map the affected public docs; preserve policy unchanged. Fresh exact-head CI and full site checks required. No product or publication change.
