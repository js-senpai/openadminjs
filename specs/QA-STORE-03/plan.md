# Plan

## Alternatives and decision

Use the existing Prisma CLI `db execute --stdin` for a PostgreSQL privilege probe, matching the existing doctor/create preflight mechanism. For the behavior already present (role refresh and web sitemap), add focused tests instead of duplicating implementation. Use the existing `useUiText` localization helper for remaining list controls. Configure Apollo's explicit stack-trace option by environment.

## Affected packages and contracts

- Root setup script and generated CLI template: PostgreSQL `db:init` diagnostics.
- API GraphQL module: production error response hygiene.
- Admin UI: RU/EN resource filter and refresh labels.
- Public web app: regression test for existing sitemap route.
- QA-STORE-03 spec and acceptance evidence.

## Tests and negative cases

- Simulate Prisma probe success, missing schema privilege, and generic connectivity failure without a live database.
- Assert production and non-production GraphQL option values.
- Render filter/table controls in RU and EN modes.
- Retain role-refresh regression and exercise the actual sitemap route with fetched API records.
- Run scoped CLI, API, admin and web tests/typechecks, template synchronization checks, and schema/policy validation as applicable.

## Migration, rollout and rollback

No database schema or persistent data change. The migration script only adds a preflight before existing `migrate deploy`; reverting the script restores prior behavior. The GraphQL change affects only production stack-frame metadata. No package will be published or merged without separate authorization.
