# Changelog

## Unreleased

- Prepare a coordinated CLI `0.3.2` and runtime archive refresh for the five packages whose existing published archive identities conflict with current source (`plugin-sdk`, `mail`, `payments`, `nest`, `prisma`). This is a candidate version update; publication and registry acceptance are pending.

- Add guarded admin role and account management, and correct development checkout setup, generated plugin exports and upload metadata display.

- Execute registered plugin routes and jobs with permission checks, render declarative admin extensions and connect public SEO hooks.
- Optimize supported images, connect account and order mail delivery, and add explicit Stripe live-mode configuration with order mode checks.

- Add trusted payment adapter registration and an opt-in OAuth-protected MCP server with role-scoped resource tools.
- Compile the development API with Nest decorator metadata.
- Add public-account management with guarded deletion, order details and permission-filtered commerce overview metrics.
- Enable opt-in local mock checkout, improve validation feedback and localize resource navigation and labels.
- Admin API: report missing related records as safe client errors on resource create/update instead of misleading duplicate conflicts.


## Unreleased

- Bound public post lists and sitemap queries; keep full content on detail only and expose posts pagination.
- Generate signed Prisma Int bounds and validate configured numeric ranges in form and inline saves.

- Support example: assign tickets to an operator-seeded, read-only support roster.
- Admin: show registered plugin widget titles on the dashboard, with independent retry.
- Admin: allow authorized operators to revoke individual active admin sessions from the user detail page.
- Docker: wait until admin HTTP is ready before the Compose stack is reported ready.

- CLI: validate administrator email input without backtracking and preserve existing validation behavior.

- CLI: make the generated Prisma command work with pnpm, npm and Yarn; use project database configuration in doctor and make Redis optional.
- CLI: report a managed upgrade that needs manual work as unapplied instead of returning success.
- Admin: validate whole-number fields consistently for create, edit, inline saving and direct API requests. The CLI now marks generated Prisma Int resource fields accordingly.
- Admin: make the emailed password reset URL open the recovery form.
- Public site: use published admin posts for the home page, post detail and sitemap; hide drafts and archived posts.
- API: resolve installed trusted npm plugins in production builds; correct the Plugin + AI setup example.
- Build: validate npm 11 artifact SBOMs without losing local-archive identity checks and ship compatible Nest declarations for strict TypeScript consumers.
- Installer: ship the Compose reference only for its supported PostgreSQL/pnpm source profile and explain how to prepare the frozen-build lockfile.
- Admin: preserve the browser-facing origin when redirecting to login behind TLS termination.

- Assistant: opt in to an operator-selected HTTPS Chat Completions provider or a local model without replacing the existing OpenAI setup.

- Admin: enable original-file downloads from file details, label the System Logs filters, hide a revoked one-time token, and derive opted-in slugs for new records.

- Admin: show authorized relationship labels rather than foreign keys in record lists and detail views.

- CRM: reject excess fractional precision, and cap new SQLite CRM inputs to prevent known cent loss at large values. PostgreSQL/MySQL keep their existing input limit.

- Admin: keep post title, status and the Open action visible on phones; retain secondary columns on desktop and in record details.

- CLI: reject invalid administrator emails and invalid API ports before creating a project, and report duplicate database and package-manager options with a clear error.

## 0.3.0 CLI / 0.2.0 runtime — 2026-12-16

- Stable V2 published to npm `latest`; all 13 runtime packages and CLI verified against exact tested archives. RC3 remains on `next`.
- CLI: concurrent npm API/admin launcher; Yarn React/ReactDOM alignment. Full public installed acceptance passed pnpm on SQLite/PostgreSQL/MySQL and npm/Yarn on SQLite (run 49866305375, artifact 17035110620).
- **Breaking since the older stable channel:** Node 20 retired; Node `^22.15.0 || ^24.0.0`. Review [V2 migration guidance](docs/v2-migration.md) before upgrade. No new dependency upgrades since the accepted source candidate.
- Production provider migration review and optional live integration acceptance remain required. See [verified release status](docs/release-status.md).

## 0.3.0-rc.3 CLI / 0.2.0-rc.3 runtime — 2026-12-16

- **Breaking:** retire Node.js 20 under accepted ADR 0004. Require `^22.15.0 || ^24.0.0` and recommend the latest patched Node 24 LTS. Upgrade Node before adopting this release; no support claim for 32-bit Windows or untested newer major versions.
- Coordinate CLI 0.3.0-rc.3 and all thirteen runtime packages 0.2.0-rc.3 to preserve immutable published archive identities. Published and accepted: release run 49801375326 and public registry acceptance 49804606794; all 14 integrity checks match, three pnpm provider/browser profiles pass, production and development audits clean. npm and Yarn generation verified; full public scaffold installs not yet established.

- Admin resource forms: refresh previously reported validation errors when their field changes; clear resolved field errors and the summary while preserving unrelated errors and submit-time checks.

- CLI runtime migration: detect deleted bundled source paths and missing packages before conversion, report file/directory substitutions, reject invalid runtime roots and preserve the explicit conflict acceptance and backup contract.

- Release candidate: assign Prisma runtime 0.2.0-rc.2 to resolve an immutable registry conflict and reject stale CLI bundled runtime inventories before registry comparison. New candidate rebuild and acceptance pending; no publication.

- Admin shell: retryable navigation loading, native accessible mobile navigation and command search, cancellable bounded search and safe result routing.

- Admin resource UI: project effective session grants, guard direct create/edit routes, make record details keyboard/touch accessible, and add labelled scroll region and native sort buttons.

- Admin tables: page-scoped bulk selection, destructive confirmation, per-record result reporting, refresh after ambiguous mutations, and native up/down or drag reorder on verified contiguous pages.

- Admin tables: typed server-side filters, explicit apply/remove/reset, page sizes, bounded page navigation and recovery after record removal. Row reorder is unavailable on filtered/search/non-order views.

- Admin resource tables: explicit keyboard/button inline saves with validation and single-flight protection, sensitive column filtering, bounded debounced list search, stale response cancellation and explicit read retry.

- Admin relation pickers: bounded debounced reads, stale-response fencing, explicit retry/empty states, native clear and keyboard focus.

- CI: defer expensive matrices and duplicate diagnostics on draft PR updates, preserve full review/main/release checks and cancel superseded PR runs.

- Admin resource forms: validate payloads before submission, preserve omitted/unchanged fields, expose bounded server validation errors, prevent concurrent submits and fence create/edit loading by route identity.

- Payments SDK: optional stable operation idempotency keys for checkout/refund, independent Stripe request namespaces, bounded development mock replay and conflict detection. Existing unkeyed API remains compatible; no live acceptance or publication.

- Mail: durable one-shot claims for built-in logical messages, generic uncertain-delivery handling, atomic password-reset token/audit and a 60-second issuance cooldown. No automatic SMTP replay.

- Storage: transactionally record opaque file deletion intents, preserve referenced keys, opt in to volume-scoped recovery, and retain bytes on ambiguous upload commits.

- Test-mode commerce: confirm provider checkout identity and durable linkage before returning URLs; retain early known-order full refunds for signed redelivery and reject incompatible payment transitions. No live payments enabled.

- Queue: persist maintenance dispatch intent before Redis, reconcile pending work after Redis loss and stop at durable terminal evidence. Demo only; not exactly-once business delivery.

- Authentication: serialize credential-bound session issuance and password resets, roll back failed refresh signing, support refresh-credential revocation without rotation, and share secure admin cookie options.

- Security: enforce exact HTTP permission slugs and explicit handler opt-in for personal read-only API tokens; share issuance and live scope filtering. No schema or seed changes.

- Operations: add strict PostgreSQL/local-storage backup bundle integrity checks and a disposable restore rehearsal; correct the quiesced capture procedure. No production restore automation.

- Assistant: enforce a single DNS/HTTPS deadline, fixed TLS identity, bounded text-only replies and a BFF fence around read-only assistant routes. Opt-in only; no legacy actions restored. See `docs/assistant-security.md`.

- Queue: user-scoped idempotency keys, bounded Redis producer operations, explicit availability, retry-aware idempotent event logs and safe demo worker payloads. See `docs/queue-reliability.md`.

- Storage: bounded reads, canonical upload validation, matching file extensions/MIME, validated media transforms and explicit post-commit hook failure semantics. Storage runtime RC2 is unpublished.

- API: require independent plugin API route/hook capabilities, reject duplicate registration, stage plugin startup, and restore displaced resource hooks on plugin removal. Trusted plugins are not sandboxed. See `docs/plugin-registration.md`.

## 0.2.0

- CLI: hardened scaffold (git-safe `.gitignore`/`.env.example`, crypto JWT secrets, atomic generation).
- CLI: `doctor` and `security check` with structured pass/warn/fail output and `--json`.
- CLI: real `db migrate|seed|studio|reset` execution, fixed `--version`/unknown-command routing.
- CLI: PostgreSQL, MySQL, and SQLite support in `openadminjs create` (pnpm-only).
- API: SQLite runtime JSON codec (`json-field-codec.ts`) for transparent Json field support.
- API: Apollo Server 5 landing page (fixes peer dependency conflict with `@nestjs/apollo`).
- CI: database matrix (PostgreSQL, MySQL, SQLite), expanded CLI tests, npm pack inspection.

## 0.1.0

- Initial MVP scaffold: CLI, resource system, API/admin/web apps and brand system.
