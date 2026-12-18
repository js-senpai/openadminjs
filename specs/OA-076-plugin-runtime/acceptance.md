# Acceptance evidence

- AC-01 covered by plugin dispatch and registration tests. A compiled API smoke test used a temporary trusted plugin and PostgreSQL to verify unauthenticated access, authorized dispatch and permission denial.
- AC-02 covered by job unit tests and the PostgreSQL and Redis integration test. The webhook test checks the signed body and transactional intent.
- AC-03 covered by SEO, admin extension and public content tests. The compiled API smoke test verified extension responses and published post metadata and sitemap entries.
- AC-04 covered by image encoding, mail delivery and PostgreSQL mail event tests. The built admin HTTP smoke verified that the verification page is public with no-referrer headers and that the dashboard remains protected.
- AC-05 covered by payment reconciliation and custom-provider integration tests using synthetic gateway data.
- AC-06 covered by the plugin, payment and mail guides and deployment configuration.

Workspace lint, typecheck, tests, build, security:check, e2e, site:check, schema:check and runtime:pack were run locally. The isolated PostgreSQL and Redis integration tests were also run with their opt-in flags. Governance policy, hook, spec and changed-path checks were run.

Live Stripe, external SMTP delivery, external OAuth provider acceptance and production deployment were not tested. The compiled HTTP smoke used an isolated local database. The workspace e2e command runs its configured smoke tests and does not establish a live browser or provider acceptance.

AC-07 was verified with the CLI test suite and a successful `node scripts/ai/check-push.mjs` run. The initial pre-push run detected generated CLI template changes in the working tree. The CLI tests now generate and remove their template in a temporary directory.

The first GitHub CI run exposed a missing EmailVerificationService provider in the isolated admin session test module. Its fixture now supplies the dependency. Both session integration test files passed locally against disposable PostgreSQL.
