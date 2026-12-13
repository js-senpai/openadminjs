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
