# RC2 provider archive acceptance

## Scope
Existing PostgreSQL and MySQL diagnostics generate a source-mode scaffold from a verified CLI tarball. SQLite already exercised migration to external runtime tarballs. A source-mode build alone does not validate the external runtime contract for other providers.

## Acceptance criteria
- PA-01: Verify the complete reference runtime archive set before use. Generate a disposable provider scaffold and invoke the installed CLI's existing `runtime --archives <dir> --apply` command before installing dependencies.
- PA-02: Fail before dependency installation if any of the 13 copied runtime source directories or TypeScript aliases survive, if a root runtime dependency does not use the expected exact version, or if the pnpm override or copied archive checksum differs from the verified reference.
- PA-03: Preserve the existing legacy migration, strict engine install, both audit scopes, schema validation, seed, build, CRM dry run and HTTP/browser checks. Local archive verification is independent of public registry readiness; neither authorizes publication.
- PA-04: Add focused offline regressions and validate shell syntax. Actual provider acceptance must be executed on a disposable network-enabled runner; do not claim a successful database or browser result from fixtures.

No production DB access, workflow edit, new dependency, runtime support change, or publication. Reuse existing downloaded artifacts and the existing provider job after its separately blocked workflow preflight is resolved.

## Evidence

Implemented on `fix/rc2-runtime-inventory`: specification 49ca7fb, regressions 8dc14b1, preflight f80f2b0, provider integration 5aed827. Node 22.16.0: RED module-not-found, then 5/5 new offline archive regressions; combined registry/preflight suite 16/16. Exact tested source and test Git blob hashes match the committed files (ced3d2b5e7570848a7f8203296a3eebd3eb348de and 232efe4755a2c94d58ec39328ecd446ea0ddc8d9). `bash -n` passed on exact provider script blob dcc448efb7bc90671470dcc18ccc82f69facbfb0. Static review: local archive check precedes DB start; installed CLI migration and copied archive check precede pnpm install; all previous audit/schema/seed/build/browser gates remain. Explicitly return on a failed docker run to avoid a readiness wait in conditional contexts. The helper verifies source directories and runtime aliases in the base TS config and root dependency pins, not the resolved installed graph; installed checks remain necessary.

Reference artifact 16622337998 is listed as unexpired (expires 2026-12-19 14:55:28 UTC), ZIP digest SHA256 7b29a70666d9f1848a88f627e92451e581f5a6ee68368ac5ffddc8a9620df334. Metadata only; bytes not downloaded or verified in this iteration. Actual PostgreSQL, MySQL, Docker, installed graph, browser, and public registry acceptance NOT RUN: Docker/pnpm absent and GitHub clone DNS failure reproduced. No workflow changes or manual runs. Earlier workflow correction still blocked; branch remains isolated and requires reviewed integration before running the existing provider workflow. No publication, deployment, main merge, or Node support change.
