# RC2 selective release integrity — M1-02 AC-06

Date: 2026-12-12. Base b399945999acafcaab241eade4d30b92cce953d5. PR #54.

## Prior exact-head CI evidence

Run 49002848279/job 150723428323 at b399945 passed frozen pnpm install, lint, typecheck, tests, additional runtime contracts, Prisma validate/migrate deploy, backup/restore, transactional resource hooks, concurrent sessions, Redis/PostgreSQL queue deduplication, build, security:check, release advisory regression tests and e2e. Run 49002848233/job 150723428110 passed agent/spec/hook/workflow/container policy, recognizable credential history scan and changed-path checks. Draft CLI matrix, provider matrix, independent packages, packaging, legacy migrations and installed external-runtime scaffold jobs were skipped. These results predate AC-06 changes and are not full release or installed candidate acceptance.

## Finding and fix

The previous selective publication script checked omitted dependencies only for registry existence, without comparing bytes, and did not traverse omitted packages' internal dependencies. Use a pure asynchronous planner after existing artifact verification and before the existing authorized publication loop. Validate the full internal dependency closure against exact manifest versions, reject cycles and invalid selections, query each member once through the existing bounded public metadata reader, require matching bytes for every unselected dependency, reject unknown/mismatch for selected packages and plan only missing selected versions in dependency-first order. Existing identical versions are skipped. Keep existing tag rules, provenance, package verification, manual workflow, and approvals. No workflow changes. The planner alone cannot authorize publication.

## Local verification

Node v22.16.0: initial module-not-found RED, then 7/7 offline node:test cases passed. Git blobs cd55f787364acfbba38e52d4cf8c677415f123cb (planner), 6d286babec57d3b2fdf716b12f27c0744d3587f3 (test) match tested files. node --check passed for exact integrated script blob 0feed69450ee072b156b2d748786a30a9c611a22. No publication script executed. Original archived ZIP SHA-256 verified again. Read actual runtime-manifest and calculate SHA-512 of its 13 tarballs locally. Internal edges are core -> resource, nest -> core, plugin-sdk -> core; no internal peer dependencies in this historical artifact. With mocked historical registry classifications, all-package plan rejects the Prisma collision, and nest-only plan rejects missing resource. Both negative assertions passed. This is offline evidence, not a live npm query. Scope is current manifest dependency graph, not arbitrary future peer/optional dependency contracts; review any future internal peer dependency before publishing.

## Remaining gates

Final-head CI and full release matrix not yet verified. Need authorized correction to earlier blocked diagnostic workflow, fresh coherent candidate archives, live registry and installed consumer checks, PostgreSQL/MySQL/SQLite archive acceptance, final security and Node support decision. No manual CI run, npm operation, tag change, merge, deployment, or modification of prior artifact. Draft PR updates may trigger automatic lightweight checks. Registry state may change between preflight and publication; npm immutability and existing failure behavior remain necessary. Partial publication is not transactional.
