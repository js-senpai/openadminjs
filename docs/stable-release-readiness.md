# Stable release readiness — 2026-12-16

Status: **STABLE PUBLISHED AND ACCEPTED — 2026-12-16.**

Stable CLI 0.3.0 and all thirteen runtime packages 0.2.0 are published under `latest`; RC3 remains under `next`. Exact release source: `688eec2316082df092f135b4c7d506c76c11bbab`. [Main CI 49850855566](https://github.com/js-senpai/openadminjs/actions/runs/49850855566) passed 15/15. [Runtime publication 49851047460](https://github.com/js-senpai/openadminjs/actions/runs/49851047460) and [CLI publication 49864551884](https://github.com/js-senpai/openadminjs/actions/runs/49864551884) succeeded after exact release validation. [Full public registry acceptance 49866305375](https://github.com/js-senpai/openadminjs/actions/runs/49866305375/job/153672543725) succeeded with installed_provider=all, reference_run_id=49864551884; evidence artifact [17035110620](https://github.com/js-senpai/openadminjs/actions/runs/49866305375/artifacts/17035110620), CLI archive artifact 17031885641, runtime archive artifact 17028679780. All 14 SHA-512 identities match. pnpm 9.15.0: SQLite, PostgreSQL, MySQL; npm 11.6.2 and Yarn 1.22.22: SQLite only. Installed public scaffolds passed the required audits, schema/init/seed/build and HTTP/browser journeys. CLI provenance transparency log: https://search.sigstore.dev/?logIndex=4439880039.

Scope: Node 22.15.0+ within 22.x or 24.x LTS; Node 20 retired. npm/Yarn PostgreSQL/MySQL, Windows installed acceptance, live OIDC/SMTP/AI provider integrations and real-money payments are NOT RUN/not certified. Use reviewed provider-specific production migrations. Passing the tested gates is not a security certification or a guarantee of compatibility with arbitrary versions. Successful trusted publication proves working authorization at publication time, not an independent audit of every owner-side setting. No new GitHub Release or manual deployment authorized by this documentation checkpoint.

The readiness table, execution order and checkpoints below preserve historical evidence from preparation; their old pending states are superseded by the accepted snapshot above.

Historical baseline: Roles: release, QA, security, docs, reviewer. Baseline main 2e615bc4c8010af1262bb177e571625291d73858. [RC3 evidence](release-status.md) is accepted, not evidence for future stable bytes.

| Gate | State / next evidence |
| --- | --- |
| RC3 public integrity | PASS 14/14; run 49804606794, artifact 17004372857 |
| RC3 provider acceptance | PASS pnpm on SQLite/PostgreSQL/MySQL, HTTP/browser; clean both audit scopes |
| RC3 npm/Yarn | Published RC3 generation PASS; original CLI failed both full tests; corrected source CLI with public RC3 runtime SQLite PASS for both (49826406102, artifact 17014201294) |
| Stable source versions | CLI 0.3.0, all thirteen runtime 0.2.0 prepared; read-only version lookups 404 for all 14 on 2026-12-16, recheck via npm registry |
| API contracts | Preserve current exports, exact internal runtime edges, Node ^22.15.0 or ^24.0.0; no new breaking changes |
| Owner trust and branch rules | Confirm current package-specific trust, permissions and environment/branch controls; prior successful publishing not proof of all settings |
| Production limits | Live OIDC/SMTP/AI and Stripe real-money certification not established; keep integrations opt-in and commerce test-only |
| Stable bytes | NOT BUILT; new versions require new archive checksums/SBOM, exact collision preflight and full CI |
| Stable publication | NOT AUTHORIZED; no changes to latest or next |

## Execution order

1. Complete targeted public registry npm and Yarn installed scaffold acceptance (SQLite first, strict engine install, lock integrity for all runtime packages, production/dev audits before scripts, schema/init/seed/build and real HTTP/browser smoke). Preserve existing pnpm all-provider acceptance. If any profile cannot pass without unsafe overrides, block promotion and explicitly document the unsupported scope; do not silently downgrade claims. Reuse retained RC3 archives and no repack for these tests.
2. Review compatibility claims, migration/rollback guidance and documented opt-in limitations. Verify owner-side controls. Keep docs consistent with actual public channels.
3. Prepare coordinated version-only stable candidate in a reviewed branch; inspect tracked manifest inventory, all internal pins, generated template inventory, runtime release/tag policy, CLI version/fixtures and documentation. No dependency upgrades without fresh evidence. Test strict frozen install, full ordinary CI and release-only validation for exact stable archives.
4. Separate owner approval for stable publication. Publish runtime dependency-first then CLI, using exact validated archive identities and OIDC. Verify every public SHA-512 and tags; stop on mismatch or uncertain write. Never overwrite RC3 or relabel prereleases as stable.
5. Run full public registry acceptance for exact stable versions and retain evidence. Publish release notes and update public stable guidance only after verified acceptance. No deployment or stable GitHub release without approval.

## Handoff

Documentation-only checkpoint; no version bump, runtime changes, credentials, merge, deployment or publication. Existing reference artifacts are retained by their CI workflow; record new exact-main reference after integration. No fresh full CI needed for the historical RC3 evidence; site checks on this documentation change remain required. Do not repeat completed RC3 validation merely to refresh a status report.

Targeted diagnostic: `.github/workflows/registry-manager-probe.yml` on the stable-readiness branch; one bounded job reuses release run 49801375326, pins npm 11.6.2 and Yarn 1.22.22, and independently executes both profiles. Existing npm workspace start command may be sequential; record actual results. No stable support claim until both pass or owner explicitly narrows the contract.

2026-12-16 probe 49807358940 failed both profiles after clean audits: npm start only launched API (artifact 17004499761), Yarn Next.js /404 prerender null useContext. Proposed concurrent npm launcher and narrowly scoped Yarn React alignment; source CLI probe uses published RC3 runtime bytes, not modified published CLI. Stable acceptance blocked pending results.

## Stable source candidate checkpoint

Probe 49826406102 / job 153522477215 at 7dd861ba passed both manager profiles, zero findings prod/all, React and ReactDOM 19.2.5 same instance from app and Next for admin/web (eight observations), full SQLite HTTP/browser journeys. Evidence 17014201294. Main RC3 remains unchanged. Draft CI 49826423452 and Agent Engineering 49826423110 passed; full matrix not run on that draft. The corrected source CLI was not published; its tests with RC3 runtimes are not tests of the new stable bytes.

Prepare 14 stable manifest versions only (all workspace links, engines, dependency ranges, exports unchanged). Add lock and launcher regressions to the mandatory release suite. Generated runtime inventory is derived by sync-template; do not check generated output into git. Before publication require ordinary full CI, release-only audits, fresh exact registry collision check and review of owner-side trust. Exact stable npm/Yarn SQLite acceptance remains required; extend the registry acceptance workflow to use actual stable archives and public packages rather than the historical RC3 probe. No claim of full npm/Yarn PostgreSQL/MySQL or Windows installed acceptance. Do not dispatch the historical source probe after changing runtime version inventory; its RC3 reference intentionally remains historical.

## Final validation handoff

At 14d273b5 draft CI 49829243233 and agent policy 49829243203 passed; full PR matrix still required. Full registry acceptance now schedules five installed profiles when installed_provider=all: pnpm on three DBs plus npm/Yarn SQLite. Both manager steps use the public verified CLI, record actual reference ID/version and retain logs/browser artifacts. Partial provider choices are diagnostics only. The historical RC3 probe is no longer push-triggered. Do not rerun that historical source test on stable manifests. After ordinary PR CI succeeds, obtain owner approval for merge and stable runtime/CLI publication; require exact main release-only validation and public acceptance. No stable status or tags changed.

Final PR CI 49840021371 reproduced one false-positive workflow guard assertion (82/83 release tests passed). `npm published` refers to the read-only probe mode, not an npm write. Tighten command-token matching while retaining all existing permission and write-command assertions. Archive builds, all three Node CLI jobs and all three legacy migration jobs passed; installed integrations still running at inspection. Baseline, agent and runtime diagnostics passed. No stable publication or merge; fresh exact-head CI remains mandatory.

## Stable publication recovery — 2026-12-16

Owner approved and merged PR #61 into main be2c1f97; full main CI 49843032674 and release-only runtime validation 49843151814 passed. Runtime dispatch selected next instead of latest. Resource 0.2.0 was acknowledged but metadata observation expired; original artifact 17021111510 and public SHA-512 now match exactly. Resource tags latest=0.0.0-stage, next=0.2.0; core stable absent. No repeat resource write. Correct resource tags with owner-authorized npm session, retain RC3 next and verify exact stable latest for all runtime packages before CLI publication. Separately main registry-acceptance registration failed (49843027797, zero jobs); PyYAML reproduced invalid unquoted colon in description. Minimal quoted description fix and regression prepared, full exact-head CI required. No product versions or runtime behavior change. Stable acceptance not complete.

## Final handoff — M1-03

Roles: release, QA, docs, reviewer. PR #62 owner-approved and merged to 688eec2316082df092f135b4c7d506c76c11bbab; corrected resource tags and delayed metadata resolved without duplicate publication. Full acceptance AC-15/AC-17 verified in successful run 49866305375; retain artifact 17035110620. Earlier 49866305375 attempt failed on delayed CLI metadata before tool installation; retry succeeded. Product stabilization gates complete for the stated scope. Documentation closeout PR only; site/agent checks required on its actual head. No version bump, republish, GitHub Release creation or manual deployment. Further owner action: review and approve documentation merge and separate GitHub Release/deployment if desired.
