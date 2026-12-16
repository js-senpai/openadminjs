# Current release registry consumer acceptance

The historical RC1 recovery workflow is deliberately not current-candidate evidence. After explicit publication approval and successful runtime-first / CLI-last publication, use a clean Linux checkout of the exact tested candidate and its two original, verified same-run artifact directories. Do not reconstruct or substitute tarballs.

```sh
node --test scripts/ai/current-registry-consumer.test.mjs
node scripts/ai/current-registry-consumer.mjs "$PWD" /absolute/path/to/candidate /absolute/path/to/runtime
```

Use Node 22.15+ or 24 LTS, npm and installed pnpm/yarn commands available to the CLI. The script verifies current tracked archive identities, all fourteen exact public registry integrity values, creates an isolated private npm consumer, verifies direct and nested lock entries before npm ci, audits production dependencies, installs with lifecycle scripts disabled and strict engines, verifies installed identities and runs the runtime import/behavior smoke and CLI help. It then generates registry-mode pnpm/npm/Yarn scaffolds with exact pins and checks for source/alias/override leakage. Temporary files are removed even on failure. Missing or conflicting versions fail before any install. No npm write, tag change, deployment or secret output is intended.

This verifies package installation and generation only. It explicitly reports installedScaffoldBrowser as not-run. A separate actual registry-mode scaffold install, schema/seed/build, HTTP/browser journey and provider acceptance is still required before stable promotion; do not confuse the existing local external archive acceptance with public-registry acceptance. Run the same checks against the final stable archive set after it exists. Keep the release report and exact CI run/SHA associated with the results.

Prepared separately from the ongoing RC3 CI, without triggering any new workflow. No network-enabled test has been run and no packages have been published.

The current-consumer planning regression is included in the mandatory portable release test list (`pnpm test:release`). The isolated npm user and global config files are distinct (npm rejects double-loading the same config), and the audit subprocess receives the same environment as install/ci. No actual public consumer install has run. At b982c0c, the new SQLite read-only collision preflight step in CI 49086865894/job 150995207994 completed successfully; per-package report not yet available while the job runs. This is collision-gate evidence, not proof of registry installation or publication readiness.

## Accepted RC3 evidence — 2026-12-16

Main 2e615bc4: release 49801375326 passed; acceptance 49804606794 with installed_provider=all passed. Evidence artifact 17004372857. All 14 exact registry identities matched, independent npm consumer and three generation profiles passed, all three pnpm installed public scaffolds passed HTTP/Chromium and both clean audit scopes. The preceding design notes are historical. Full public npm/Yarn scaffold installs and fresh stable-version acceptance remain open.
