# Acceptance evidence

Base revision `9acda3e` already routes the Plugins menu to `/plugins`. Browser verification confirmed the correct destination for AC-05.

| Criterion | Evidence |
| --- | --- |
| AC-01 | Development metadata and exception diagnostics tests passed. A running Nest watch API returned 400 for invalid login input and handled valid logins against disposable PostgreSQL. |
| AC-02 | Public account service and UI tests passed, including permission and deletion eligibility checks. The running API created an account, updated its name and password, rejected the old token after reset and rejected access after blocking. The PostgreSQL integration test verified concurrent deletion and protection of linked, active and mixed-realm accounts. |
| AC-03 | Order detail service and UI tests passed. The running API returned order items and transactions and completed a mock refund. |
| AC-04 | Mock checkout tests passed. The running API completed checkout and returned the same order on replay. Production mock rejection and redirect restrictions are covered by tests. |
| AC-05 | API client, form and navigation tests passed. Chromium showed the Plugins destination and a red invalid price border and focus outline. |
| AC-06 | Analytics tests passed. The running API returned commerce counts and paid revenue after checkout. |
| AC-07 | Resource and locale tests passed, including Russian search, pagination and overview period controls. Chromium showed Russian navigation after changing the language. |

Workspace `lint`, `typecheck`, `test`, `build`, `security:check`, `e2e`, `site:check`, `schema:check` and `runtime:pack` completed successfully. The Nest runtime contract suite and spec and policy checks also passed. Scoped admin tests and type checks were rerun after the final localization changes.

The default test run skipped 19 API integration tests requiring separately configured disposable database services. The targeted PostgreSQL smoke and public-account deletion integration test were run separately. The repository security check reported missing runtime environment configuration and a pre-existing hardcoded seed password warning. Live Stripe, Redis, SMTP, production deployment and a full installed-tarball browser flow were not tested. The report's SQLite installation scenario was not reproduced in the PostgreSQL smoke.
