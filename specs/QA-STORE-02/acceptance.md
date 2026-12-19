# Acceptance evidence — QA-STORE-02

## Completed checks

- `node scripts/ai/check-spec.mjs` — passed; spec structure is valid.
- `node scripts/schema.mjs check` — passed; Prisma schema matches its modules.
- `node --test scripts/dev-memory.test.mjs` — passed (1 test).
- `node --check` on the API/admin dev launchers and shared memory helper, including the generated CLI template helper — passed.
- Acceptance test path check — passed; all eight criteria reference existing test files.
- Changed-path policy check against the current working tree — passed; behavior changes have a matching `spec.md` and `acceptance.json`.
- `git diff --check` — passed.

## Not run

- Vitest package suites, lint, typecheck, build, security checks, E2E, installed artifact checks and the full CI matrix — NOT RUN. The workspace has no `node_modules`; the repository pins pnpm 9.15.0, while only pnpm 11.25.0 is available. Corepack could not download the pinned version because registry DNS lookup failed (`EAI_AGAIN registry.npmjs.org`).
- Disposable PostgreSQL privilege variants and the 4 GB API/admin browser smoke test — NOT RUN. Required dependencies and disposable PostgreSQL/browser services are unavailable in this environment.

These checks remain necessary before merge. No database grants, production data changes, release, deployment or publication were performed.
