# QA-STORE-03 — Close remaining store onboarding findings

## Problem and current evidence

The follow-up QA report for CLI 0.3.3 confirmed two remaining low-priority defects and several partial or unverified findings: `db:init` exposes Prisma diagnostics on privilege failure, production GraphQL responses include stack frames, and some resource-list controls remain English in Russian locale. The same report did not re-verify role refresh and reported `/sitemap.xml` missing.

The CLI package manifest is advanced to the next unpublished patch candidate, 0.3.4, because npm archives are immutable and the CI installed-scaffold gate rejects repacking already-published CLI 0.3.3. The published stable remains 0.3.3 until a separately approved release.

Inspection of the current main branch shows role creation already increments the access-management revision and has a regression test. A generated `apps/web` app also already mounts `/sitemap.xml`, backed by published-post and plugin sitemap data. These two findings need regression evidence, not duplicate implementations.

## Desired behavior and public contracts

- AC-01: PostgreSQL `db:init` checks the exact schema privilege required by its `migrate deploy` path and prints actionable, secret-free guidance on failure; unrelated connection failures remain concise and do not reveal raw Prisma output.
- AC-02: Apollo stack traces are disabled in production responses and remain available in non-production for debugging.
- AC-03: Resource filter and refresh controls render Russian labels when the Russian locale is selected, including accessible names and status text.
- AC-04: Creating a role refreshes the role list used by the administrator form; the new role is immediately selectable without reloading the page.
- AC-05: The generated public web app serves `/sitemap.xml` as XML containing the static routes and published post paths from the API sitemap endpoint.

## Scope and non-goals

Fix `NEW-01`, `NEW-02`/`BUG-002`, and remaining `LOW-01`/`NEW-05` items. Add regression coverage for `BUG-006` and `NEW-03`, which are already implemented on the current branch. Do not add a sitemap endpoint to the API, broaden GraphQL authorization, alter role permission checks, or change database privileges automatically. Real Stripe, live SMTP, MySQL, and Docker checks remain outside this report's remaining findings.

## Security, compatibility and constraints

The database preflight must use the project's effective `DATABASE_URL` and must not print it or raw Prisma error text. `db:init` uses reviewed migrations with `migrate deploy`; it must not require `CREATEDB` or run `migrate dev`. GraphQL stack-frame exposure is disabled only in production so local diagnostics remain useful. Sitemap output contains only existing public content and is limited by the current API paging/protocol bounds.

## Acceptance criteria

- AC-01: A PostgreSQL role missing `USAGE`/`CREATE` on `public` receives a `GRANT` instruction before migration, with no raw engine output; a healthy role proceeds and an unreachable DB reports a concise connectivity error.
- AC-02: Apollo's effective production configuration sets `includeStacktraceInErrorResponses` to false; development/test config keeps the current diagnostic behavior.
- AC-03: Filters, filter field/value controls, clear/apply actions, refresh button, and blocked-list status have Russian strings in RU mode; English strings remain in EN mode.
- AC-04: The existing role creation regression test proves a successful mutation reloads roles and exposes the new role in the assignment form.
- AC-05: A route regression test calls the actual web sitemap handler and verifies XML content type, static entries, API-derived post entry, and last-modified output.
