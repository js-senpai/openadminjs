# OA-067 — Exact deal amounts and CRM journey

- AC-01: Keep deal amounts exact across CRM create/edit, REST and PostgreSQL. Reject inputs with more than two fractional digits before writing. The browser sends decimal strings; keep compatible ordinary numeric JSON input.
- AC-02: Verify the installed CRM workflow on PostgreSQL and Redis: linked company and contact, deal stage changes, notes/calls, filtering, and queue completion. Verify a reviewed PostgreSQL migration for previously installed CRM models.
- Scope: the installable CRM example and opt-in decimal validation; do not change default number/money or existing unrelated resource contracts. No production database migration or package publication.
