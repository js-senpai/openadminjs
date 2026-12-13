# RC3 coverage baseline — 2026-12-13

Source head b982c0c; [coverage job 150994224531](https://github.com/js-senpai/openadminjs/actions/runs/49086865883/job/150994224531). The isolated pnpm tooling installation succeeded. Coverage measurement ran across the workspace, and production and development audits each reported zero advisories (exit 0). The sole failing coverage status was @openadminjs/core: both re-export contract tests passed, but V8 reported 0/0 lines, statements, functions and branches. The tracked core source directory has only index.ts (a resource-layer re-export facade and type declarations) and index.test.ts. Resource-layer coverage is measured separately.

Classify this exact zero-counter successful report as not-applicable-reexports, not 100% and not type-only. Keep metrics null. Other package names, missing or malformed reports, nonzero test exits and unexpected nonzero counters are not excused. If core later contains measured executable code it is measured normally. No change to the runtime API, dependency graph or test execution.

Observed lines coverage:
| Project | Lines | Branches |
| --- | ---: | ---: |
| Admin | 70.58% | 66.82% |
| API | 54.34% | 45.91% |
| CLI | 57.96% | 46.63% |
| Resource | 57.64% | 41.13% |
| Nest | 92.81% | 88.50% |
| Web | 18.36% | 18.75% |
| Brand | 7.14% | 0% |

20 projects measured; three type-only, Prisma uses another runner, core was report-missing. These are per-project coverage metrics, not an aggregate or a release coverage threshold. Prioritize API/resource/CLI contract and failure paths after release blockers are closed; do not inflate coverage by counting empty files.

Regression added for the facade classification, failure and malformed-report cases. Static checks only so far; actual baseline must rerun. Staged alongside the current registry consumer harness; not integrated while full CI is active.

## Verified local regression run

Node v22.16.0: `node --test baseline.test.mjs` passed 8/8, 0 failures. The two reconstructed local files were verified by `git hash-object` against the exact staged GitHub blobs: baseline-lib.mjs 84b59a23a0fb1b78613e763ebfd2d6df00945f2f, baseline.test.mjs c0ea06501c6bc8b81d8e45265db18374c5730800. No workspace install or Vitest coverage rerun locally; pnpm unavailable and GitHub clone DNS unavailable. Full coverage CI remains required.

At b982c0c, current registry preflight [job 150995207994](https://github.com/js-senpai/openadminjs/actions/runs/49086865894/job/150995207994) printed the complete 14-package report: all thirteen runtime versions 0.2.0-rc.3 and CLI 0.3.0-rc.3 missing, zero mismatches or unknown responses; collisionCheckPassed=true, registryReady=false, cliPublication=blocked. SQLite external-runtime acceptance succeeded. Preserve these as observations for b982c0c only. No npm publication or public consumer acceptance.
