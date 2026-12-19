# Acceptance evidence

| ID | Test / command | Actual result | Evidence |
| --- | --- | --- | --- |
| AC-01 | `node --test scripts/db-init.test.mjs` | PASS (3 tests) | Fake Prisma CLI verifies grant guidance, connection error redaction, and probe-before-migrate order. |
| AC-02 | `pnpm --filter @openadminjs/api test` | NOT RUN | Workspace dependencies are absent; the pinned pnpm 9.15.0 download was blocked by DNS (`EAI_AGAIN registry.npmjs.org`). |
| AC-03 | `pnpm --filter @openadminjs/admin test` | NOT RUN | Workspace dependencies are absent; the pinned pnpm 9.15.0 download was blocked by DNS (`EAI_AGAIN registry.npmjs.org`). |
| AC-04 | `pnpm --filter @openadminjs/admin test` | NOT RUN | Existing role-refresh implementation and regression test are present, but the suite could not run without dependencies. |
| AC-05 | `pnpm --filter @openadminjs/web test` | NOT RUN | Existing route and new route regression test are present, but the suite could not run without dependencies. |

## Fresh review and remaining risks

Review confirmed that PostgreSQL privilege diagnostics are captured and filtered before display; DB grants are never changed. Apollo stack frames are disabled in production only. The sitemap remains in the public web app, with no duplicate API route. The remaining React/Vitest suites and package typechecks could not run because dependencies were absent and network DNS could not fetch the repository-pinned pnpm version.

Additional checks passed: `node scripts/sync-template.mjs`, `node scripts/check-static-site.mjs`, `node scripts/test-release.mjs --workspace` (85 tests), `node scripts/schema.mjs check`, `node scripts/ai/check-spec.mjs`, `node scripts/ai/check-changed.mjs 0314e28432ad0583e530b3e1f06e78ee9fe298a0`, `node --check` on both database scripts, and `git diff --check`.

The source CLI candidate is `openadminjs@0.3.4`; npm `latest` remains 0.3.3. No publish workflow was started.
