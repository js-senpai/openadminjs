# RC3 public registry scaffold browser acceptance — staged

## Scope and acceptance criteria

Use the exact tested main candidate (4676da1) and original artifact directories from CI 49099505766 (CLI 16670336882, runtime 16670033170). This branch adds acceptance tooling only. It does not change package versions, published artifacts, the release branch, or publication workflows.

- AC-01: before any installation, require all 14 exact published identities to match the verified original SHA-512 archives. Missing/mismatched registry entries fail closed.
- AC-02: install the exact public CLI, verify its npm lock entry, generate registry-mode scaffold and reject local runtime sources/aliases/overrides.
- AC-03: verify pnpm v9 root pins, runtime package integrity and runtime dependency references against the original archive inventory; reject file/link/version drift. Freeze the verified lock for installation.
- AC-04: on a disposable Linux runner execute both scaffold audits, provider schema validation, initialization, seed, CRM dry-run, production build and existing real HTTP/Playwright smoke. PostgreSQL and MySQL use new pinned-image containers on loopback random ports; SQLite uses a disposable file. No external database URL is accepted.
- AC-05: each provider has independent evidence; no success marker until the smoke exits successfully. No publish, dist-tag, deploy, or production data changes.

## Commands after all 14 versions are published

Use a fresh disposable Ubuntu runner for each provider with Node 22.15+ or 24 LTS, npm, pnpm 9.15.0, Docker (for non-SQLite) and browser dependency installation permissions. Install no repository dependencies just to run these tools. Checkout this acceptance branch (same tracked release inventory), download and extract the two original archives into private directories outside the checkout, and run:

```sh
node --test scripts/ai/public-scaffold-lock.test.mjs
node scripts/ai/current-registry-consumer.mjs "$PWD" /absolute/candidate /absolute/runtime
OA_DISPOSABLE_RUNNER=1 bash scripts/ai/public-scaffold-browser.sh /absolute/candidate /absolute/runtime sqlite /absolute/new-evidence-sqlite
```

Repeat the final command on separate disposable runners with postgresql and mysql and new evidence paths. Keep the original artifacts and per-provider reports. Inspect the browser evidence before stable promotion. The smoke binds localhost 3000/4000; do not run against an existing app. The helper uses pnpm for installed browser acceptance; npm and Yarn generation-only checks are covered by current-registry-consumer. No claim of actual installed npm/Yarn scaffold acceptance.

## Evidence and limitations

Node 22.16.0 local fixture run: 3/3 tests passed (one exact peer-suffixed lock; twelve negative mutations). Baseline files were independently reproduced and their Git blob hashes matched the repository; the added snapshot regression first failed on the baseline, then passed with the fix. Require a matching snapshot for each runtime reference and prohibit peer-suffixed duplicate package-resolution records. This closes the tested snapshot gap, not every possible pnpm lockfile behavior. The tests use synthetic lock data, not a real public installation. The actual provider script is unexecuted; no public RC3 versions existed at the verified main preflight. Require actual run, lock inspection, browser results, and clean audit before calling this gate accepted. No CI rerun or main modification is needed to stage the scenario. Do not reuse generated database credentials or run on production.
