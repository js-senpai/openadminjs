# SQLite concurrency

OpenAdminJS configures file-backed SQLite at API startup: WAL mode and a default Prisma connection_limit=1 when the URL has no explicit setting. Existing explicit connection limits are respected. Startup fails if WAL cannot be enabled; use a writable local filesystem and stop competing writers before retrying. In-memory SQLite is excluded from WAL. PostgreSQL and MySQL do not receive SQLite PRAGMAs or URL changes.

For a generated project on the previous release, stop API instances and use a SQLite-aware backup before manually enabling WAL on the actual database file (PRAGMA journal_mode=WAL) and adding ?connection_limit=1 (or &connection_limit=1) to DATABASE_URL. Do not delete -wal/-shm files or copy only the main database while it is open. Deploy a single API instance with SQLite; for multiple API replicas or sustained concurrent writes prefer PostgreSQL. Keep rate limits enabled. HTTP 503 indicates temporary database unavailability; do not blindly retry non-idempotent mutations. Client disconnect does not guarantee rollback; use idempotency where appropriate. No measured throughput guarantee.

The 2026-12-17 external benchmark is not an independently reproduced result. See specs/M4-01-sqlite-stress for verification status.
