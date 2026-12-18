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

- Baseline commit `38e6654e89baff13418766965f6f2099cd694960`; PR #72 CI run `50333394427` passed normal engineering and installed PostgreSQL/MySQL gates but failed the SQLite npm archive collision preflight on the six listed identities.
- PR #70 and #71 have passing CI at their current heads, but both are drafts and neither has review submissions. Main branch-protection details were unavailable to the integration; merge eligibility must be confirmed by GitHub at merge time.
- Read-only npm metadata queries confirm the five proposed runtime `0.2.2` versions and `openadminjs@0.3.2` are currently absent. A locally regenerated archive set did not reproduce all old-version hashes from the official CI artifact, so it is not release evidence; the authoritative preflight must run on CI's pinned install and exact uploaded artifacts.
- No package has been published by this work.
