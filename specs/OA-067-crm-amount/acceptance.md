# Verified result

- PostgreSQL 17.12: widening the previous CRM integer field preserved the existing rows; all migrations applied to a new database independently.
- Built source-mode CRM on PostgreSQL 17.12 and Redis 8.0.2: 16/16 browser/API checks passed, including companies, linked contacts, deals, filtered pipeline, activity notes/calls, and queue recovery after a Redis restart.
- The browser and REST both stored 120.50 exactly. After PostgreSQL restart, both rows and both durable audit snapshots held the same decimal string. A third fractional digit returned HTTP 422 for REST and inline validation without POST in the browser.
- Admin suite: 165 passed; CLI: 139 passed; scoped API: 35 passed; Nest boundary: 19 passed; CRM example: 2 passed.
- No release, deployment or production database changes.
