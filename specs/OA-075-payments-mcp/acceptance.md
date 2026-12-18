# Acceptance evidence

The base is `4de26a6` on `codex/report-bugfix`. The feature workflow used architecture, implementation, security, QA, documentation and review roles in one executor.

| Criteria | Evidence |
| --- | --- |
| AC-01 | Provider registration and checkout tests passed. The custom gateway integration test passed against disposable PostgreSQL after applying the additive migration. |
| AC-02 | Existing payment regression tests passed in the workspace suite. The PostgreSQL test exercised concurrent checkout, invalid signatures, duplicate delivery, provider switching and a signed refund. |
| AC-03 | Signed JWT tests passed for audience, token type, expiry and scopes. A real local Streamable HTTP client connected using a test issuer and JWKS. |
| AC-04 | Protocol tests passed. The HTTP test verified origin rejection, denied writes and rejection after the account was blocked. |
| AC-05 | The deployment guide describes provider registration, OAuth configuration, permissions and limitations. |

The frozen install, workspace lint, typecheck, test, build, security check, E2E smoke, static site check, schema check and runtime package packing passed. Policy and hook tests, policy structure and spec validation passed. After an additional registration validation fix, scoped tests, API lint and API typecheck passed again.

The security check reported missing local runtime environment configuration and a hardcoded password warning in the existing CLI seed template. No critical issues were reported.

The standalone pre-push check completed lint, typecheck and tests, then failed its final clean-tree check because the existing CLI test lifecycle regenerates tracked and untracked template files. Those generated changes were removed after the check. The repository has no local Git hooks configured.

Live gateway payments, a real external OAuth authorization server, ChatGPT connection and production deployment were not tested. The local payment adapter and issuer were synthetic fixtures. The OAuth server and gateway-specific adapter must be configured and tested by the operator.
