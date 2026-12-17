# Acceptance evidence

- AC-01: UI tests initially failed on the missing label in list and detail. The repaired tests assert deduplication, use of the configured field, invisibility of denied labels, and aborting obsolete page requests.
- AC-02: Service tests assert narrow DB projection, owner scope, request bounds, and no query for denied resources/fields. The installed-smoke script checks the HTTP projection, invalid body handling, and personal-token denial.
- AC-03: Production-built source-mode CRM with real PostgreSQL 17.12, Redis 8.0.2 and Chromium. Browser actions covered the four CRM resource views, deal amount precision, relationships in lists and details, renamed-company label refresh, mobile navigation, Jobs, Audit Logs, cancel/confirm deletion and logout. Workspace tests and the 17 disposable DB/queue integration cases passed locally.

This scope does not certify the entire product, optional live integrations, or the deployment environment. The final GitHub installed-provider and dependency-audit matrix is required before release. No data migration is required for the relationship-label change.
