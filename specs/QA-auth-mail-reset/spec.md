# AUTH-MAIL-001: browser password recovery

- AC-01: The stock admin sign-in offers password reset requests; successful reset-request responses use the same account-neutral wording.
- AC-02: The emailed `/reset-password?token=…` route works without a session and submits a new password via the same-origin, bounded authentication proxy. The existing API remains authoritative for token validity and session handling.
- AC-03: A successful reset links back to sign-in, without authenticating automatically. Missing, expired, rate-limited and unavailable states are usable. Passwords and tokens must not appear in client logs, links, outgoing referrers or browser storage. An expired link can be replaced from the UI.
- Do not change reset token issuance, user realms, API credentials, CSRF, or account permissions.

## Acceptance checks

- `apps/admin/app/reset-password/page.test.tsx`: emailed route is public, query credential disappears, browser only POSTs to the recovery proxy, mismatched input is not submitted, and a missing link offers an actionable recovery path.
- `apps/admin/app/api/auth/password/recovery.test.ts`: valid same-origin recovery posts reach existing API routes with bounded JSON, account-neutral response, no session cookie, and retry information.
- `apps/admin/components/auth-guard.test.tsx` and `apps/admin/app/login/login-interaction.test.tsx`: no identity probe for recovery pages, sign-in link is discoverable, and protected routes keep their prior guard.
