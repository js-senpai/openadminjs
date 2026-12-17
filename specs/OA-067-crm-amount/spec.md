# OA-067 — Exact deal amounts and CRM journey

- AC-01: Keep deal amounts exact across CRM create/edit, REST and PostgreSQL. Reject inputs with more than two fractional digits before writing. The browser sends decimal strings; keep compatible ordinary numeric JSON input.
- AC-02: Verify the installed CRM workflow on PostgreSQL and Redis: linked company and contact, deal stage changes, notes/calls, filtering, and queue completion. Verify a reviewed PostgreSQL migration for previously installed CRM models.
- Scope: the installable CRM example and opt-in decimal validation; do not change default number/money or existing unrelated resource contracts. No production database migration or package publication.

- AC-03 (SQLite safety): on fresh SQLite CRM installs, reject decimal inputs longer than 15 characters (including sign and decimal separator) at the resource boundary instead of accepting values that can silently lose cents. PostgreSQL and MySQL keep the existing 17-character resource limit. Verify a real SQLite round trip within the bound. Existing projects must apply the SQLite resource guard manually after checking their data; changing database representation is deferred to a reviewed migration. No automatic schema or database changes for existing installs.
