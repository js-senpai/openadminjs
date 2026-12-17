# M4-01 — SQLite stress-test follow-up

## Problem and current evidence
External 0.3.0 report dated 2026-12-17: S-1 concurrent SQLite writes stall; S-2 uniqueness errors are obscured by contention; S-3 server work outlives client disconnect; S-4 login audit may fail after session commit. Current source at e6f5e5b015f6b82ec10cb76cd3992a68479d138f lacks SQLite initialization and timeout classification. P2002 already maps to 409. Login DTO short-password rejection and rate limits are intentional. Throughput numbers and S-3 cancellation claims are not independently reproduced.

## Desired behavior
- AC-01: For file-backed SQLite, default Prisma pool to one connection unless explicitly configured; initialize and verify WAL before API readiness. Preserve URL paths/options and other providers.
- AC-02: Map known Prisma operation/pool timeouts and transaction write conflicts to sanitized 503; retain 409 for unique constraints. Log safe error code/status and stack frame locations without exception messages or data.
- AC-03: Commit password and OIDC login session and audit together; failure must not return credentials or leave a committed unaudited session.
- AC-04: Exercise concurrent creates and a duplicate slug race through actual installed SQLite HTTP API in existing CI; check successful and conflict responses with bounded client wait.

## Non-goals and constraints
No weakening authentication, automatic retries of writes, database schema changes, global limit changes, generic request cancellation, or release publication. PostgreSQL/MySQL behavior unchanged except shared failure classification and login atomicity. SQLite is single API instance/local storage by default, not a multi-writer cluster. Explicit pool overrides are operator responsibility.
