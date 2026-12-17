# OA-068 — Readable relationship values
- AC-01: List and detail views show the configured label of readable related records. Missing, inaccessible, and unconfigured values remain safe; raw foreign keys still back edits and API records.
- AC-02: The session-only REST lookup returns only bounded ID/label pairs under existing resource, field, owner and system scopes. It does not expand ordinary records, change GraphQL, or allow personal-token access.
- AC-03: An installed CRM with PostgreSQL and Redis supports the browser workflow for companies, contacts, deals and activities, with grouped lookup traffic and no uncaught errors.
