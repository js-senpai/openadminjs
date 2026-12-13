# M1-01 — Read-only registry recovery preflight

## Problem
The 2026-11-29 registry snapshot showed 11 matching candidate archives, three missing runtime RCs and stage placeholders on latest. A green packaging job is not a complete public release.

## Scope
Use the original historical run 45856669005 and its validated manifests; build a deterministic recovery plan from current public registry observations. Do not publish, promote, grant trust or change credentials. The plan is a review artifact, not authorization.

## Acceptance
- AC-01: Require all fourteen exact candidate versions, verified reference archives, known source run and a complete manifest. Reject unknown/missing/duplicate entries, integrity mismatch, unavailable registry and unexpected missing versions.
- AC-02: Plan only the still-missing subset of resource/core/auth in dependency-first order, with matching public prerequisites; distinguish tag repair from new publication. Never propose prerelease latest promotion.
- AC-03: Report blocked installation while the dependency closure or next tags are incomplete. When all candidate versions and next tags match, perform an isolated registry-only install and verify lockfile versions/integrities, runtime imports and CLI help. No lifecycle scripts during install.
- AC-04: Run in read-only CI, retain artifacts even if blocked, fail on invalid evidence or failed smoke, and do not equate a valid recovery plan with release readiness.

## Non-goals
Actual publication and provenance decisions require maintainer approval. No automatic tag mutation, no broad republish, no production deployment or claim of complete generated-project acceptance. Historical artifacts may expire; do not rebuild and assume byte identity.

## Independent CLI acceptance
Even while runtime registry installation is blocked, install only the verified public CLI in an isolated directory and generate pnpm/npm/yarn projects in registry mode with --no-install, SQLite and no Git. Verify exact runtime pins, no local runtime overrides or copied runtime package directories, no local archive directory, and no runtime TypeScript aliases in each generated project. This is generation-only, not proof the generated projects can install or run. Verify every occurrence of an OpenAdminJS candidate in the consumer lock, including nested dependencies, not just top-level entries.

Generation smoke requires the explicitly requested package managers on PATH even with --no-install (published CLI resolvePackageManager). CI installs pinned pnpm and Yarn into temporary tooling, without modifying workspace dependencies. Failure diagnostics identify the package manager and redact the generated fixture password.

## Current-candidate post-publication acceptance

- AC-05: A manual main-only read-only job downloads both artifact sets from a successful CI or publication run for the exact checkout SHA. Refuse failed, incomplete, foreign, wrong-SHA, wrong-workflow or non-main references. Require public SHA-512 equality for all fourteen packages before installation. Reuse existing current consumer install, audit, import/help and generation-only checks. No repacking, publishing, OIDC permissions or stable promotion. Installed scaffold browser/provider matrix remains separate.

- AC-06: Optional installed pnpm/SQLite acceptance reuses the verified public CLI in the same disposable consumer. Generate a registry-mode scaffold, require all 13 exact pnpm v9 runtime lock entries and integrity before dependency scripts, audit both scopes, frozen install, recheck unchanged lock and installed identities, validate schema, initialize/seed, build and run existing production HTTP/Chromium smoke. Default enabled on manual dispatch; generation-only results remain distinct. Other providers and package manager installation remain separate gates. No package changes or publication.

- AC-07: Manual registry acceptance selects all/SQLite/PostgreSQL/MySQL/none (default all). Reuse one verified public package install and CLI. Run installed pnpm provider smoke sequentially with pinned database images, loopback ports, bounded readiness, isolated evidence and cleanup of only owned containers. No existing user databases, package rebuilds, publishing or extra automatic CI. Stop on any failed provider. Generation-only remains explicit; full npm/Yarn installed provider testing remains separate.
