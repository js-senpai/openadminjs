# RC2 provider archive acceptance

## Scope
Existing PostgreSQL and MySQL diagnostics generate a source-mode scaffold from a verified CLI tarball. SQLite already exercised migration to external runtime tarballs. A source-mode build alone does not validate the external runtime contract for other providers.

## Acceptance criteria
- PA-01: Verify the complete reference runtime archive set before use. Generate a disposable provider scaffold and invoke the installed CLI's existing `runtime --archives <dir> --apply` command before installing dependencies.
- PA-02: Fail before dependency installation if any of the 13 copied runtime source directories or TypeScript aliases survive, if a root runtime dependency does not use the expected exact version, or if the pnpm override or copied archive checksum differs from the verified reference.
- PA-03: Preserve the existing legacy migration, strict engine install, both audit scopes, schema validation, seed, build, CRM dry run and HTTP/browser checks. Local archive verification is independent of public registry readiness; neither authorizes publication.
- PA-04: Add focused offline regressions and validate shell syntax. Actual provider acceptance must be executed on a disposable network-enabled runner; do not claim a successful database or browser result from fixtures.

No production DB access, workflow edit, new dependency, runtime support change, or publication. Reuse existing downloaded artifacts and the existing provider job after its separately blocked workflow preflight is resolved.

Status: candidate implementation pending.
