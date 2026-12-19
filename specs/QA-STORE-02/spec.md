# QA-STORE-02 — Store onboarding and admin regressions

## Problem and current evidence

The 2026-12-19 independent store QA report found PostgreSQL onboarding friction, optional URL validation failures, no public delivery path for uploaded product images, plugin action documentation drift, generic payment errors, weak internal error diagnostics, development memory pressure, and several small admin usability inconsistencies. The report was exercised against published CLI/runtime archives at repository HEAD `5f539ad6a88d040f13907a21300a3b7170ab0ab0`.

## Desired behavior and public contracts

- AC-01: PostgreSQL setup and `doctor` explain missing schema `CREATE` and shadow database `CREATEDB` privileges before the migration fails with an opaque Prisma error; no privilege is changed automatically.
- AC-02: Clearing an optional URL persists a cleared value, and resource validation responses continue to identify invalid fields for the admin form.
- AC-03: Admins can explicitly publish supported image assets; only published PNG/JPEG/WebP files are available from the public store route, and private or unavailable assets return the same not-found response.
- AC-04: Plugin action route declarations, validation, runtime behavior and documentation use the top-level `route` contract; invalid actions are visibly unavailable with an explanation.
- AC-05: Public payment endpoints return only approved reconciliation messages; internal failures include a request ID and safe diagnostics in logs without exposing secret-bearing messages.
- AC-06: The standard development command runs API and admin with hot reload on a 4 GB development machine without the reported OOM kill.
- AC-07: Role creation refreshes the administrator role selector; RU table controls are translated; refund errors for unknown orders remain accurate when a provider is disabled; notification resource fields match documented create/update input.
- AC-08: Protected file downloads, realm/owner authorization, existing payment reconciliation, and migration history remain unchanged.

## Scope and non-goals

Fix the confirmed BUG-001–006, DOC-01/02, OBS-01 and LOW-01–04 findings from the attached QA report. Reproduce each against the current checkout before changing behavior. Do not add a storefront, product variants/categories, order fulfillment statuses, live payment integrations, or automatic database grants.

## Security, compatibility and constraints

Public image delivery is explicit opt-in and limited to PNG, JPEG and WebP. Existing assets default to private. Unknown, private and unsupported assets are indistinguishable to public callers. Preserve existing migration SQL and add a forward-only migration. Do not log raw exception messages, causes, request bodies, payment payloads or secrets.

## Acceptance criteria

- AC-01: Missing PostgreSQL privileges produce safe, actionable CLI/doctor guidance; sufficient privileges continue to work.
- AC-02: Empty optional URL updates clear stored values; malformed values produce field-specific 422 responses.
- AC-03: Published supported images stream with safe headers; private, unsupported and missing files return 404; admin download remains authorized.
- AC-04: Top-level plugin action routes execute; malformed/missing routes are rejected and explained; docs match the contract.
- AC-05: Safe payment reconciliation messages are preserved; arbitrary provider errors stay generic; logs correlate with request IDs and contain no secret-bearing messages.
- AC-06: API and admin dev servers retain hot reload and shut down cleanly while staying within the 4 GB acceptance environment.
- AC-07: Regression scenarios for roles, RU table labels, unknown-order refunds and notification fields pass.
- AC-08: Existing migration history, authorization boundaries and negative privacy cases pass their scoped tests.

## Open decisions

None. Public image delivery requires `PUBLIC_API_ORIGIN` so the admin can provide a stable absolute URL for storefront use.
