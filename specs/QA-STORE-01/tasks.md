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
- Manual browser repro: submitting a non-existent file relation during post create previously surfaced a generic record conflict. The implemented create path was re-exercised through the resource service with a synthetic Prisma `P2003`; it returned HTTP 400 without database details. API build and 32 resource-service tests passed. The final release CI and public registry acceptance also passed their installed-scaffold HTTP/browser journeys on SQLite, PostgreSQL and MySQL.
- Coordinated release: owner authorized the stacked release through PRs #70–#72. All three PRs were merged in dependency order. Main commit `589e0d808354ada804cb7e887dfe18e6024e34f2` passed [CI 50342949554](https://github.com/js-senpai/openadminjs/actions/runs/50342949554). [Runtime publication 50343000787](https://github.com/js-senpai/openadminjs/actions/runs/50343000787) and [CLI publication 50347955370](https://github.com/js-senpai/openadminjs/actions/runs/50347955370) succeeded with exact CI archives and provenance. [Full registry acceptance 50349777388](https://github.com/js-senpai/openadminjs/actions/runs/50349777388/job/155323740994) verified all 14 SHA-512 identities, installed public scaffolds for pnpm on SQLite/PostgreSQL/MySQL and npm/Yarn on SQLite, and passed required audits, schema/init/seed/build and HTTP/browser journeys. See [accepted versions and integrity](../../docs/release-status.md).
