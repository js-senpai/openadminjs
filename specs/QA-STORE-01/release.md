# QA-STORE-01 Coordinated release plan

## Scope and acceptance

Release the reviewed store QA fixes and their stacked prerequisites from PRs #70, #71 and #72 through the repository's main-only release workflows.

- RLS-01: Candidate versions have unique npm archive identities and the exact package dependency graph is recorded.
- RLS-02: Full required CI and release-only security gates pass for the exact main commit; installed CLI/runtime and browser/database acceptance is green.
- RLS-03: Runtime archives are published in dependency order from the verified workflow artifact, then the CLI archive is published from its verified workflow artifact.
- RLS-04: Registry acceptance confirms exact package versions, SHA-512 integrity and expected `latest` tags; release status and changelog record observed evidence.
- RLS-05: Any failed check, registry mismatch or approval gate stops publication; no immutable version is overwritten and no check is bypassed.

## Release plan

1. Bump only the six candidates whose current archive integrity conflicts with npm: `@openadminjs/plugin-sdk`, `@openadminjs/mail`, `@openadminjs/payments`, `@openadminjs/nest`, and `@openadminjs/prisma` to `0.2.2`, and `openadminjs` to `0.3.2`. Keep the eight already-matching runtime versions at `0.2.1`.
2. Run read-only candidate preflight and complete the full CI matrix on the exact candidate. Confirm all 14 tarballs and bundled runtime inventory from the same artifact set.
3. Make the stacked PRs reviewable and merge #70, #71, then #72 in dependency order, only when GitHub's required checks and merge rules allow each merge. Re-run checks on changed bases.
4. On `main`, run the official runtime workflow with `publish=true`, all packages, and `dist_tag=latest`; wait for its CI/security gates and required environment approval. Then run the official CLI workflow with `publish=true` and `documentation_patch=false`.
5. Run registry acceptance and update release status with exact workflow URLs, commit SHA, versions, integrity and tags.

## ADR — immutable archive conflict

The existing version numbers for six packages identify different published tarballs than the current source artifacts. Keep the release candidate coherent by assigning new immutable versions only to those six packages; unchanged packages retain their verified archive identities. The CLI version increments because its bundle and runtime version inventory change. Publish exact CI-tested archives in dependency order using the existing trusted-publishing workflows. No manual publish, tag promotion, migration, or bypass is part of this plan.

## Current evidence

- PRs #70, #71 and #72 were merged in dependency order. Exact release source is main `589e0d808354ada804cb7e887dfe18e6024e34f2`.
- Main CI 50342949554 passed. Runtime publication 50343000787 and CLI publication 50347955370 passed using the exact tested CI archives and npm provenance. The runtime publisher safely stopped when npm metadata for newly published versions was delayed, then resumed only after registry visibility; it did not repeat successful publish writes.
- Full registry acceptance 50349777388 passed with `installed_provider=all` and `reference_run_id=50347955370`. It verified all 14 exact SHA-512 identities, public npm package installation, pnpm installed scaffolds for SQLite/PostgreSQL/MySQL, npm and Yarn installed scaffolds for SQLite, required audits, schema/init/seed/build and HTTP/browser journeys. Evidence artifact: [17252371448](https://github.com/js-senpai/openadminjs/actions/runs/50349777388/artifacts/17252371448).
- Exact published versions, `latest` tags and registry SHA-512 values are recorded in [release status](../../docs/release-status.md). CLI provenance transparency log: https://search.sigstore.dev/?logIndex=4468823377.
