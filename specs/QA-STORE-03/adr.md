# ADR — QA-STORE-03 remaining findings

## Decision

Keep the existing public sitemap contract in `apps/web` and the existing role-refresh implementation. Protect both with direct regression coverage. Add the least-privilege PostgreSQL schema probe to `db:init`, explicitly disable Apollo stack traces in production, and route remaining resource-list text through the existing locale helper.

## Rationale

The follow-up report's sitemap observation came from testing the API/admin processes without the generated public web app. Adding another sitemap endpoint would duplicate the existing web route and blur the API/web boundary. The role form already reloads roles after successful mutations, so an additional data flow is unnecessary. The other findings are narrow and do not require package-contract or schema changes.

## Consequences

Generated projects receive clearer database setup guidance while retaining reviewed migration behavior. Production GraphQL responses no longer expose stack frames. The public web sitemap and role selector behavior become protected by tests. No migration, permission grant, or registry release is part of this decision.
