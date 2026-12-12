# ADR 0004 — retire Node.js 20 for the stable 0.3 release

- Status: Proposed — owner approval required; no public runtime contract changed
- Date: 2026-12-12
- Context: dependency security release gate; GHSA-7mx3-vvmw-hjmv and GHSA-c4qx-w738-7hr3

## Context

The tested workspace graph has a clean development audit and two production high findings in @graphql-tools/utils 11.1.0. The patched 12.0.2 candidate passed GraphQL tests on Node 22, but requires @whatwg-node/promise-helpers ^2.0.0; every observed 2.x release requires Node >=22.15.0. Registry evidence for newer patched utils releases did not establish Node 20 compatibility. Sharp requires >=20.9, and Vite-related development dependencies also have patch-level engine floors. Node.js 20 is EOL according to the official release table (https://nodejs.org/en/about/previous-releases; checked 2026-12-12). Its use for a new security-sensitive stable release is undesirable.

## Proposed decision

Require Node >=22.15.0 as the provisional minimum, subject to strict engine inventory and validation of the complete graph. Recommend the latest patched Node 24 LTS for users. Validate Node 22 and 24 and evaluate Node 26 LTS before advertising support for it. Use an engine range matching actual tested supported versions, not a blanket claim about all newer majors. If any dependency requires a higher minimum, revise this proposal before acceptance. This is an intentional breaking change to the previously advertised Node 20 support.

## Alternatives

- Keep Node 20: blocked by the currently known patched GraphQL graph; wait for an upstream compatible fix. Do not suppress audit findings.
- Force an older promise helper or disregard its engine: rejected without upstream compatibility/security evidence.
- Raise minimum to Node 24 only: simpler but unnecessarily excludes Node 22 users if full checks pass.

## Acceptance and migration

Owner accepts this ADR before applying the final GraphQL patch or retiring Node 20. Inventory package manifests and runtime archive generator, CLI init/doctor checks and error messages, scaffold templates, README/site/docs, Docker images, CI matrices and release workflows. Align minimum supported Node version everywhere, add boundary regression tests and migration guidance for existing projects. Check strict engine installation at the exact minimum plus current supported LTS versions, all existing full CI, fresh pnpm/npm/Yarn consumers, packaged runtime dependencies and both release audit scopes. Update changelog and support policy; do not mark stable before all gates pass. Existing Node 20 projects should upgrade their runtime before adopting the new version. Retain prior release artifacts for rollback, with known security limitations disclosed; do not claim an older release is secure.

No database schema changes, publication, deployment or main merge authorized by this proposal.
