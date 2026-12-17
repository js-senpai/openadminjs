# Plan

1. Reproduce truncation with the published CRM on PostgreSQL and add regressions at form, API validation and example schema boundaries.
2. Keep validated decimal strings through the API and update CRM amount storage without changing unconfigured money fields.
3. Verify the PostgreSQL widening migration with existing data and clean initialization, then run the representative CRM and Redis journey in the built app.
