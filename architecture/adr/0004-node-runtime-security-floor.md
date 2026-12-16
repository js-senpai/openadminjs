# ADR 0004 — retire Node.js 20 for the stable 0.3 release

- Status: Accepted — owner approved 2026-12-13; RC3 implemented and public registry acceptance passed 2026-12-16; stable release acceptance pending
- Date: 2026-12-12
- Context: dependency security release gate; GHSA-7mx3-vvmw-hjmv and GHSA-c4qx-w738-7hr3

## Context

The tested workspace graph has a clean development audit and two production high findings in @graphql-tools/utils 11.1.0. The patched 12.0.2 candidate passed GraphQL tests on Node 22, but requires @whatwg-node/promise-helpers ^2.0.0; every observed 2.x release requires Node >=22.15.0. Registry evidence for newer patched utils releases did not establish Node 20 compatibility. Sharp requires >=20.9, and Vite-related development dependencies also have patch-level engine floors. Node.js 20 is EOL according to the official release table (https://nodejs.org/en/about/previous-releases; checked 2026-12-12). Its use for a new security-sensitive stable release is undesirable.

## Accepted decision

Retire Node 20. The approved RC3 engine range is `^22.15.0 || ^24.0.0`; recommend the latest patched Node 24 LTS. Node 23, 25 and 26 are not in this release contract. Final support claims remain gated on strict installation and acceptance. The optional Sharp win32/ia32 variant requires Node 20; do not claim 32-bit Windows support. Static lockfile inventory found 614 engine declarations, with that platform-specific exception at 22.15.0 and 24.0.0. Select CLI 0.3.0-rc.3 and thirteen runtime packages 0.2.0-rc.3 to avoid reusing immutable published versions; exact registry URLs returned 404 on 2026-12-13, to be rechecked before publication. This is an intentional breaking change to the previously advertised Node 20 support.

## Alternatives

- Keep Node 20: blocked by the currently known patched GraphQL graph; wait for an upstream compatible fix. Do not suppress audit findings.
- Force an older promise helper or disregard its engine: rejected without upstream compatibility/security evidence.
- Raise minimum to Node 24 only: simpler but unnecessarily excludes Node 22 users if full checks pass.

## Acceptance and migration

Owner explicitly accepted retirement of Node 20 on 2026-12-13 and authorized RC3 implementation. The candidate already contains the tested GraphQL patch; no new dependency override is required for this slice. Inventory package manifests and runtime archive generator, CLI init/doctor checks and error messages, scaffold templates, README/site/docs, Docker images, CI matrices and release workflows. Align minimum supported Node version everywhere, add boundary regression tests and migration guidance for existing projects. Check strict engine installation at the exact minimum plus current supported LTS versions, all existing full CI, fresh pnpm/npm/Yarn consumers, packaged runtime dependencies and both release audit scopes. Update changelog and support policy; do not mark stable before all gates pass. Existing Node 20 projects should upgrade their runtime before adopting the new version. Retain prior release artifacts for rollback, with known security limitations disclosed; do not claim an older release is secure.

No database schema changes, publication, deployment or main merge authorized by this decision.
