# Tasks

- [x] Review the QA report against the current source and define acceptance criteria.
- [x] Implement guarded access management and the scaffold and interface fixes.
- [x] Exercise MCP over local HTTP with identity mapping and revoked access.
- [x] Complete the applicable workspace checks and record remaining limits.
- [x] Map invalid relation references on generic create/update to a safe client error while preserving delete conflict semantics.

## Evidence

- `pnpm install --frozen-lockfile`, `pnpm test`, `pnpm lint`, `pnpm typecheck` and `pnpm build` passed.
- `pnpm e2e`, `pnpm schema:check`, `pnpm site:check`, spec and changed path checks passed. The repository E2E command includes an auth test and a file smoke check.
- The opt in MCP HTTP test passed with a local JWKS issuer and a mapped identity. The reported external issuer failure remains unverified.
- The access management integration test passed against a fresh local PostgreSQL cluster after applying all migrations. The cluster was stopped and removed.
- `pnpm security:check` reported no critical issues. It warned that the API environment file was missing and flagged a password prompt in the seed source.
- Local OIDC, SMTP and Stripe HTTP protocol fixtures passed, including negative cases. Live external providers and real payments were not exercised.
- Runtime packing and installation of 13 packages in an independent npm consumer passed in a temporary workspace.
- A local browser walkthrough verified login, navigation and access forms. It exposed missing mixed-realm accounts. The PostgreSQL regression test reproduced the failure and passed after preserving public roles during admin changes.
- Generated Compose configuration validated and image compilation completed. Full deployment and TLS smoke were not completed because image export exhausted available disk space. The test build was stopped and its tagged images removed.
- Manual browser repro: submitting a non-existent file relation during post create previously surfaced a generic record conflict. The implemented create path was re-exercised through the resource service with a synthetic Prisma `P2003`; it returned HTTP 400 without database details. API build and 32 resource-service tests passed. A fresh full browser rerun remains pending.
- Release attempt: CI run 50332121766 passed the normal workspace job and most release matrices, but the read-only SQLite registry preflight failed because candidate archives for `@openadminjs/plugin-sdk@0.2.1`, `@openadminjs/mail@0.2.1`, `@openadminjs/payments@0.2.1`, `@openadminjs/nest@0.2.1`, `@openadminjs/prisma@0.2.1` and `openadminjs@0.3.1` do not match the published hashes. No package was published. PR #72 is also stacked on draft PRs #71 and #70; the release workflow only publishes from `main`. Coordinated version/inventory updates and merging those parent changes are outside this PR's scope.
- Coordinated release follow-up: owner authorized expanding the scope through PRs #70–#72. See [release plan](release.md). Candidate versions are bumped for the six archive conflicts; the exact candidate collision check, full release gates, ordered PR merges and official publication remain pending. No package was published.
