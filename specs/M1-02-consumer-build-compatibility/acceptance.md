# Acceptance
Candidate authored; exact-head tests and consumer acceptance pending. See docs/runtime-consumer-compatibility-followup4.md for prior evidence and limitations.

2026-12-12: run 48982999029 did not reach consumer validation; the new test attempted to require ../webpack.config.cjs from apps/api rather than ./webpack.config.cjs. This is a fixture failure, not a verified red regression. Corrected path and app directory, retain original-config red assertion (checkout depth three includes fd989ec). Separate API, UI, Storybook, site and consumer diagnostics; a failure still makes the job fail. No acceptance claimed.

Run 48983330633, job 150661023706, b0e0097: expected root-only Vite red assertion failed against original config; corrected config passed 2/2 build regressions. 53/53 API tests, 111/111 CLI, 155/155 Admin passed. Fresh pnpm and Yarn clean audits, real install, SQLite validation, resource/API build passed. npm optional Apollo peer diagnostic still ERESOLVE; remove that fixture addition and test a flat utils override in npm only. AC-01 verified, AC-02 pnpm/Yarn verified in this limited scope, npm pending. Full installed HTTP/browser and final release acceptance not established.

Run 48986471021/job 150670995669 at e7a8c47: diagnostic npm/pnpm source resolution, lock pin validation, both audits, actual installs and API builds succeeded according to completed job step. Promote verified npm fixture transformation to CLI/template, then reproduce regression against old adapter and rerun unmodified generated npm scaffold; full final acceptance pending. Browser step still running when recorded.

Completed result: npm prod/dev exit 0, all lock pin checks and installed API build successful. pnpm likewise clean. Browser viewer login timeout unrelated to dependency resolution; generated npm policy still needs exact-head acceptance.
