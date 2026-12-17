# AUTH-04: Revoke a specific admin session

- AC-01: From an existing Users detail record an operator with both `users.read` and `users.sessions.revoke` can list active admin sessions with creation, activity and expiry timestamps, select a specific session and confirm revocation. Each result page is bounded and the current browser session is excluded.
- AC-02: Admin JWT and both grants are required for list and revoke. No personal tokens, cross-realm sessions, broad logout or token material. Only an active matching user/session pair is modified. Existing default non-admin roles gain no grants.
- AC-03: The existing auth and refresh paths honor revocation immediately on their next authorization check. An actor audit is committed with the revocation; an already gone or mismatched session is not changed or audited.
