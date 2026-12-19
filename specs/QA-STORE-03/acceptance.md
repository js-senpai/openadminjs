# Acceptance evidence

| ID | Test / command | Actual result | Evidence |
| --- | --- | --- | --- |
| AC-01 | `node --test scripts/db-init.test.mjs`; CI 50464756580 | PASS (3 local tests; full workspace test job passed) | Fake Prisma CLI verifies grant guidance, connection error redaction, probe-before-migrate order, and CI's root test suite. [CI](https://github.com/js-senpai/openadminjs/actions/runs/50464756580/job/155712244470) |
| AC-02 | API suite in CI 50464756580 | PASS | Root `pnpm test` passed in CI, including API tests. [CI](https://github.com/js-senpai/openadminjs/actions/runs/50464756580/job/155712244470) |
| AC-03 | Admin suite in CI 50464756580 | PASS | Root `pnpm test` passed in CI, including the filter and resource table localization tests. [CI](https://github.com/js-senpai/openadminjs/actions/runs/50464756580/job/155712244470) |
| AC-04 | Admin role-refresh regression in CI 50464756580 | PASS | Existing implementation refreshes roles after a successful create; the regression test passed in the full suite. [CI](https://github.com/js-senpai/openadminjs/actions/runs/50464756580/job/155712244470) |
| AC-05 | Web sitemap route regression in CI 50464756580 | PASS | The generated web handler returned XML with API-derived paths, static entries, and last-modified data. [CI](https://github.com/js-senpai/openadminjs/actions/runs/50464756580/job/155712244470) |

## Fresh review and remaining risks

Review confirmed that PostgreSQL privilege diagnostics are captured and filtered before display; DB grants are never changed. Apollo stack frames are disabled in production only. The sitemap remains in the public web app, with no duplicate API route. The full GitHub CI job passed lint, typecheck, tests, build and e2e. The external Cloudflare Workers Builds status failed; it is not a required branch-protection check.

Additional checks passed: `node scripts/sync-template.mjs`, `node scripts/check-static-site.mjs`, `node scripts/test-release.mjs --workspace` (85 tests), `node scripts/schema.mjs check`, `node scripts/ai/check-spec.mjs`, `node scripts/ai/check-changed.mjs 0314e28432ad0583e530b3e1f06e78ee9fe298a0`, `node --check` on both database scripts, and `git diff --check`.

The source CLI candidate is `openadminjs@0.3.4`; npm `latest` remains 0.3.3. No publish workflow was started.
