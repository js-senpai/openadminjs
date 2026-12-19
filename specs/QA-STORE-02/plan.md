# Plan

## Alternatives and decision

Keep plugin actions on the existing top-level `route` contract and correct the docs rather than adding a second `config.route` alias. Add explicit opt-in public visibility to file assets; default existing and new uploads to private. Return allowlisted static payment reconciliation messages only. Optimize the existing parallel dev workflow rather than requiring a different user command.

## Affected packages and contracts

API, admin UI, CLI, Prisma schema/migration, plugin documentation and generated CLI template. Add `FileAsset.isPublic` (default false), `PUBLIC_API_ORIGIN`, and public `GET /store/files/:id`. Keep the existing authorized admin download endpoint and same 404 privacy behavior for non-public assets.

## Tests and negative cases

Add unit, service, controller and UI regression tests for privilege preflight, field errors, public/private image delivery, invalid plugin routes, safe payment errors/logging, dev process memory behavior, role refresh, Russian table strings, refunds for unknown orders and notification payloads. Exercise a disposable PostgreSQL role with and without required privileges; run the 4 GB development/browser smoke test where the environment supports it.

## Migration, rollout and rollback

Add a forward-only nullable-safe Boolean migration with default false. `PUBLIC_API_ORIGIN` is required before publishing images; deploy the migration before enabling publication. Roll back by disabling publication and reverting the code; retain the additive column and migration history. No grants, production data, payment providers or packages are changed automatically.
