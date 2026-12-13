# Runtime and consumer compatibility probe (approval pending)

This disposable branch combines the independently verified final GraphQL candidate with a proposed portable dependency policy. It does NOT change the accepted runtime contract on PR 49. Owner approval of ADR 0004 remains required.

Evidence: run 48980049153, job 150650528422, base 1578f96. Both candidate audit scopes exit 0, no findings. Engine-strict installed Node 22, API typecheck/build, 12 GraphQL tests and Storybook build passed. Reconstructed exact GraphQL patch, old hunk contexts and new blob prefixes checked. Lock blob 6ec6696a85cd99ba8fe92a99f3c81e6f4c9f7b1c; runner SHA256 3c8c0a53d47fde0fa50075f6f0767168d1f16e5098d1616036a0c8ca28a6dd5e (not independently recomputed).

## Scope / acceptance

- Preserve the verified workspace lock. Test strict engines at the proposed minimum 22.15.0 and current Node 24. No engine bypass.
- A generated pnpm project retains the reviewed root override policy. npm converts parent selectors into nested objects, preserving the parent pin via "." and keeping global version-qualified selectors. Yarn Classic uses a separately explicit resolution map; unsupported selectors without a map fail before modifying the project. The initial explicit Yarn map is a hypothesis, not evidence of equivalent graphs; fresh installed audit and build acceptance are mandatory.
- Reproduce the nested-override regression against the base adapter, then run the corrected CLI tests. Fresh source scaffold in three separate temporary directories, resolve with each actual package manager, capture audit exit codes and summaries. No local archive/registry runtime acceptance is implied. No production database, credentials, publication, main merge or deployment.
- A clean source consumer audit alone is not release acceptance. Registry-mode scaffolds, independently packed runtime archives, browser and DB matrices, legacy upgrades and portable runtime policy must still pass. The workflow is scoped to this probe branch, read-only and time-bounded; no extra draft matrix runs.
- Known risk: Yarn's selector semantics and npm override conflict rules differ from pnpm. If a manager reports errors or findings, do not widen version ranges blindly or suppress audit checks. Fix and rerun only the affected profile. Keep public Node 20 metadata unchanged in this proposed branch until ADR approval; test the proposed runtime floor, not a claimed change.
