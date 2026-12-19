# Verified release status

## Stable 0.3.3 accepted — 2026-12-19 (current snapshot)

Stable CLI 0.3.3 and all thirteen runtime packages listed below are published under `latest`; RC3 remains under `next`. Exact release source: main `d5035dfccfc1071d7dd4bea77931cbd14a459140`. [Main CI 50449362440](https://github.com/js-senpai/openadminjs/actions/runs/50449362440) passed. [Runtime publication 50449416627](https://github.com/js-senpai/openadminjs/actions/runs/50449416627) and [CLI publication 50450606061](https://github.com/js-senpai/openadminjs/actions/runs/50450606061) passed their release gates and published provenance-backed archives. CLI provenance transparency log: https://search.sigstore.dev/?logIndex=4480813415. [Full public registry acceptance 50451530438](https://github.com/js-senpai/openadminjs/actions/runs/50451530438/job/155670561106) succeeded with `installed_provider=all`, `reference_run_id=50449362440`; evidence artifact [17295700700](https://github.com/js-senpai/openadminjs/actions/runs/50451530438/artifacts/17295700700). The acceptance matched all 14 exact SHA-512 identities, passed pnpm installed scaffolds with SQLite, PostgreSQL and MySQL, and passed published npm and Yarn installed scaffolds on SQLite. Schema/init/seed/build, clean dependency audits and HTTP/browser journeys passed.

| Package | Version | `latest` | SHA-512 integrity |
| --- | --- | --- | --- |
| `openadminjs` | 0.3.3 | 0.3.3 | `sha512-wT0dyT6e3e1to00Gexo2gcG8DK+Zy/vziYMghlbNtTA+bHYg0RAOz57uuWnOuhqHnqdTGGuybeAYa+hW/XNbow==` |
| `@openadminjs/resource` | 0.2.1 | 0.2.1 | `sha512-rW2owxUa7kjshHCFyeZi8IZPYSlR2QumkyMUy3SKSTZzYdLBb5rlaigKoAm13UBEmEhfNRa5G8aMSwerSkAh/g==` |
| `@openadminjs/core` | 0.2.1 | 0.2.1 | `sha512-slRq5CWnGO1FuLAhaSDP59ObEXyEXKcxEaadqaDv4vfnAMhetyF3GtPUi+rpgXjrbf3r2LMEBf3gMG4TrHyd2Q==` |
| `@openadminjs/auth` | 0.2.1 | 0.2.1 | `sha512-e/8XQCSDw3LzFBMMdD45i+DF0k9EyxD81dyXTRW71T2E0w1EQ2ber4hqveyeYJbjTyJSMmFWKJMN7MECVew4eQ==` |
| `@openadminjs/permissions` | 0.2.1 | 0.2.1 | `sha512-cF8WgfWP86ldIi9ejgMPwe3ROWu6eZMTnclUWSl+1OnBiRzc6DJ+/5iuUj9OG4pN7anrsrIIzl/2tyXBkGgKcQ==` |
| `@openadminjs/payments` | 0.2.2 | 0.2.2 | `sha512-bj+JjuB6fTbRMxw5ZsH3ktOwb6TJsyWE2CMK8ys8T8cBp2083QBeq7XoQ2TZBX1qELz7gQBa4jdgZf8eZvfy8w==` |
| `@openadminjs/plugin-sdk` | 0.2.2 | 0.2.2 | `sha512-IEUitZJuWg10SnBb5Wggqs0Rdzdc6vIkXYmXtN7K/EDi2qmHQIj0X1m5osKRlyOk//Fm8m17w6OvPOsg8VP48g==` |
| `@openadminjs/storage` | 0.2.1 | 0.2.1 | `sha512-2mBnFoZXSHYPtxzCv7weVoHX7SSVcMRgdJQTHoEwRahwVzXUGgDxVI59jHGzSwrc900e/yncASokos4SKi56IQ==` |
| `@openadminjs/queue` | 0.2.1 | 0.2.1 | `sha512-G0SCvv3SNhsHz1S6F5nx0qFIwTEDOx8PODmD1+HAVZuNag8GWfNEWb33x4noH6bhPpqMCW8sqDiH7COHUfGYDw==` |
| `@openadminjs/notifications` | 0.2.1 | 0.2.1 | `sha512-8Bj1OY6IwSzCpAvpx48dfUnpe22TNcq/FH4k4UA7IBFhcKkwGNTTg5KD2FbBCc2o2xBTUtCpsQF5Wgn2laOurA==` |
| `@openadminjs/mail` | 0.2.2 | 0.2.2 | `sha512-ia8xOISN8iTz2NViiSz8b4PdvbM1bc1VfLpaMkMCD+0jZ9BHiOK66gQhBVj/N4FgxWA8lHxAChC8DN035U20sg==` |
| `@openadminjs/nest` | 0.2.3 | 0.2.3 | `sha512-ZK8c7rAWOGXvPEd7xBwJIu0VMwoLhFCN8pep9R9CCgSA1Bo6muDGR8Q/PnFESXuz9RCLfxBX15rX2UhFwbjf0Q==` |
| `@openadminjs/admin-client` | 0.2.1 | 0.2.1 | `sha512-N01gTy0x3hZGvuLsVf5r/4vSvZQy8QnBKIgTLYLNRtgL0HFN/miHlaECxPHNvYl+EAA0C11cHMEsDToNMQuoxQ==` |
| `@openadminjs/prisma` | 0.2.3 | 0.2.3 | `sha512-8aZDy1W5QqIq63WyYDEWQsicVWh2yz1/4y1pdAkN+aTI684URNmvM4GE1eQuOu6v4vdl8Em0hqV4xRaMaOfE0w==` |

Scope: Node 22.15.0+ within 22.x or 24.x LTS; Node 20 retired. npm/Yarn PostgreSQL/MySQL, Windows installed acceptance, live OIDC/SMTP/AI provider integrations and real-money payments are NOT RUN/not certified. Use reviewed provider-specific production migrations. Passing the tested gates is not a security certification or a guarantee of compatibility with arbitrary versions. Successful trusted publication proves working authorization at publication time, not an independent audit of every owner-side setting. No new GitHub Release or manual deployment was performed.

Use `npx openadminjs@0.3.3 create my-app --pm pnpm --runtime registry`. Unqualified CLI installs now resolve stable 0.3.3 at this verified snapshot. The previous stable 0.3.2 section below is historical; older sections do not supersede this status.

## Stable 0.3.2 accepted — 2026-12-18 (historical snapshot)

Stable CLI 0.3.2 and all thirteen runtime packages listed below are published under `latest`; RC3 remains under `next`. Exact release source: main `589e0d808354ada804cb7e887dfe18e6024e34f2`. [Main CI 50342949554](https://github.com/js-senpai/openadminjs/actions/runs/50342949554) passed. [Runtime publication 50343000787](https://github.com/js-senpai/openadminjs/actions/runs/50343000787) and [CLI publication 50347955370](https://github.com/js-senpai/openadminjs/actions/runs/50347955370) passed their release gates and published provenance-backed archives. [Full public registry acceptance 50349777388](https://github.com/js-senpai/openadminjs/actions/runs/50349777388/job/155323740994) succeeded with `installed_provider=all`, `reference_run_id=50347955370`; evidence artifact [17252371448](https://github.com/js-senpai/openadminjs/actions/runs/50349777388/artifacts/17252371448). The acceptance verified all 14 exact SHA-512 identities and installed public scaffolds with pnpm on SQLite, PostgreSQL and MySQL, plus npm and Yarn on SQLite. Required schema/init/seed/build, audits, HTTP and browser journeys passed. CLI provenance transparency log: https://search.sigstore.dev/?logIndex=4468823377.

| Package | Version | `latest` | SHA-512 integrity |
| --- | --- | --- | --- |
| `openadminjs` | 0.3.2 | 0.3.2 | `sha512-bNhkOkCTs9CLIihBjfR6WC87ZdF+RlBOZd2qCXSXoJnFDJQh3v1Alp4G/XATb4sGjWHmqKnFt9NTd3uhT0Hrug==` |
| `@openadminjs/resource` | 0.2.1 | 0.2.1 | `sha512-rW2owxUa7kjshHCFyeZi8IZPYSlR2QumkyMUy3SKSTZzYdLBb5rlaigKoAm13UBEmEhfNRa5G8aMSwerSkAh/g==` |
| `@openadminjs/core` | 0.2.1 | 0.2.1 | `sha512-slRq5CWnGO1FuLAhaSDP59ObEXyEXKcxEaadqaDv4vfnAMhetyF3GtPUi+rpgXjrbf3r2LMEBf3gMG4TrHyd2Q==` |
| `@openadminjs/auth` | 0.2.1 | 0.2.1 | `sha512-e/8XQCSDw3LzFBMMdD45i+DF0k9EyxD81dyXTRW71T2E0w1EQ2ber4hqveyeYJbjTyJSMmFWKJMN7MECVew4eQ==` |
| `@openadminjs/permissions` | 0.2.1 | 0.2.1 | `sha512-cF8WgfWP86ldIi9ejgMPwe3ROWu6eZMTnclUWSl+1OnBiRzc6DJ+/5iuUj9OG4pN7anrsrIIzl/2tyXBkGgKcQ==` |
| `@openadminjs/payments` | 0.2.2 | 0.2.2 | `sha512-bj+JjuB6fTbRMxw5ZsH3ktOwb6TJsyWE2CMK8ys8T8cBp2083QBeq7XoQ2TZBX1qELz7gQBa4jdgZf8eZvfy8w==` |
| `@openadminjs/plugin-sdk` | 0.2.2 | 0.2.2 | `sha512-IEUitZJuWg10SnBb5Wggqs0Rdzdc6vIkXYmXtN7K/EDi2qmHQIj0X1m5osKRlyOk//Fm8m17w6OvPOsg8VP48g==` |
| `@openadminjs/storage` | 0.2.1 | 0.2.1 | `sha512-2mBnFoZXSHYPtxzCv7weVoHX7SSVcMRgdJQTHoEwRahwVzXUGgDxVI59jHGzSwrc900e/yncASokos4SKi56IQ==` |
| `@openadminjs/queue` | 0.2.1 | 0.2.1 | `sha512-G0SCvv3SNhsHz1S6F5nx0qFIwTEDOx8PODmD1+HAVZuNag8GWfNEWb33x4noH6bhPpqMCW8sqDiH7COHUfGYDw==` |
| `@openadminjs/notifications` | 0.2.1 | 0.2.1 | `sha512-8Bj1OY6IwSzCpAvpx48dfUnpe22TNcq/FH4k4UA7IBFhcKkwGNTTg5KD2FbBCc2o2xBTUtCpsQF5Wgn2laOurA==` |
| `@openadminjs/mail` | 0.2.2 | 0.2.2 | `sha512-ia8xOISN8iTz2NViiSz8b4PdvbM1bc1VfLpaMkMCD+0jZ9BHiOK66gQhBVj/N4FgxWA8lHxAChC8DN035U20sg==` |
| `@openadminjs/nest` | 0.2.2 | 0.2.2 | `sha512-W8txnbz6c7d/ZdfC9XFIosYqvjjsEmyD/8NPe+1cu3dFMJeibm1xee81mp1kfjtbU4nj8IarFZG+xjghtZ0bhA==` |
| `@openadminjs/admin-client` | 0.2.1 | 0.2.1 | `sha512-N01gTy0x3hZGvuLsVf5r/4vSvZQy8QnBKIgTLYLNRtgL0HFN/miHlaECxPHNvYl+EAA0C11cHMEsDToNMQuoxQ==` |
| `@openadminjs/prisma` | 0.2.2 | 0.2.2 | `sha512-KpLjcADBrQJUQNBxlcUS3rAkKSWrcX/rU13MKailCSqNbRmzaT6MXiqekX56hvGInkTxAfq8IVYN4jYT+VQcKg==` |

## Stable 0.3.0 accepted — 2026-12-16 (historical snapshot)

Stable CLI 0.3.0 and all thirteen runtime packages 0.2.0 were published under `latest`; RC3 remained under `next`. Exact release source: `688eec2316082df092f135b4c7d506c76c11bbab`. [Main CI 49850855566](https://github.com/js-senpai/openadminjs/actions/runs/49850855566) passed 15/15. [Runtime publication 49851047460](https://github.com/js-senpai/openadminjs/actions/runs/49851047460) and [CLI publication 49864551884](https://github.com/js-senpai/openadminjs/actions/runs/49864551884) succeeded after exact release validation. [Full public registry acceptance 49866305375](https://github.com/js-senpai/openadminjs/actions/runs/49866305375/job/153672543725) succeeded with installed_provider=all, reference_run_id=49864551884; evidence artifact [17035110620](https://github.com/js-senpai/openadminjs/actions/runs/49866305375/artifacts/17035110620), CLI archive artifact 17031885641, runtime archive artifact 17028679780. All 14 SHA-512 identities matched. pnpm 9.15.0: SQLite, PostgreSQL, MySQL; npm 11.6.2 and Yarn 1.22.22: SQLite only. Installed public scaffolds passed the required audits, schema/init/seed/build and HTTP/browser journeys. CLI provenance transparency log: https://search.sigstore.dev/?logIndex=4439880039.

## RC3 accepted — 2026-12-16 (historical snapshot)

CLI 0.3.0-rc.3 and all thirteen runtime packages 0.2.0-rc.3 are public on npm and accepted. Source: main `2e615bc4c8010af1262bb177e571625291d73858`. [Release run 49801375326](https://github.com/js-senpai/openadminjs/actions/runs/49801375326) passed 16 mandatory jobs (15 validation + publish); [public registry acceptance 49804606794](https://github.com/js-senpai/openadminjs/actions/runs/49804606794) verified all 14 exact SHA-512 identities, independent npm consumer, pnpm installed public scaffolds on SQLite/PostgreSQL/MySQL with HTTP/browser tests and clean production/development audits, and pnpm/npm/Yarn generation. Evidence artifact 17004372857. The CLI next tag is 0.3.0-rc.3 and latest remains 0.2.1. RC3 is a prerelease, not the stable V2 release.

Use `npx openadminjs@0.3.0-rc.3 create my-app --pm pnpm --runtime registry` for RC3 evaluation, with Node ^22.15.0 || ^24.0.0 and provider-specific migration review. Unqualified npx uses the older latest channel. Full installed npm/Yarn public scaffolds, production provider integrations, and untested operating systems are not established by this acceptance.

## Historical stable release preparation (before approval)

Proposed coordinated CLI 0.3.0 and runtime 0.2.0, preserving accepted engines and public APIs. Read-only exact version lookups on 2026-12-16 returned 404 for all fourteen proposed versions; recheck from the real release runner before any write. Do not retag RC3 as stable. See [stable readiness checklist](stable-release-readiness.md). All following older observations are historical; they do not supersede the current snapshot.

## RC3 implementation checkpoint — 2026-12-13

Owner accepted ADR 0004. RC3 source branch `release/rc3-node22` coordinates CLI 0.3.0-rc.3 and thirteen runtime packages 0.2.0-rc.3 with Node ^22.15.0 || ^24.0.0. This is unpublished source, not release acceptance. The following RC1/RC2 registry and test observations are historical. Exact fresh build, dependency audits, provider/browser acceptance and registry integrity preflight are still required.

Snapshot, not a live registry feed. Evidence: [registry audit run 46215993029](https://github.com/js-senpai/open-admin-js/actions/runs/46215993029/job/141200144998), PR #49 head a395c5d. Original archives from successful CI/publish run [45856669005](https://github.com/js-senpai/open-admin-js/actions/runs/45856669005) were downloaded, checked against SHA-256 manifests and compared with public registry dist.integrity (SHA-512).

| Package | Candidate | latest | next | Integrity |
| --- | --- | --- | --- | --- |
| openadminjs | 0.3.0-rc.1 | 0.2.0 | 0.3.0-rc.1 | match |
| @openadminjs/resource | 0.2.0-rc.1 | 0.0.0-stage | absent | not public |
| @openadminjs/core | 0.2.0-rc.1 | 0.0.0-stage | absent | not public |
| @openadminjs/auth | 0.2.0-rc.1 | 0.0.0-stage | absent | not public |
| @openadminjs/permissions | 0.2.0-rc.1 | 0.0.0-stage | 0.2.0-rc.1 | match |
| @openadminjs/plugin-sdk | 0.2.0-rc.1 | 0.0.0-stage | 0.2.0-rc.1 | match |
| @openadminjs/storage | 0.2.0-rc.1 | 0.0.0-stage | 0.2.0-rc.1 | match |
| @openadminjs/queue | 0.2.0-rc.1 | 0.0.0-stage | 0.2.0-rc.1 | match |
| @openadminjs/notifications | 0.2.0-rc.1 | 0.0.0-stage | 0.2.0-rc.1 | match |
| @openadminjs/mail | 0.2.0-rc.1 | 0.0.0-stage | 0.2.0-rc.1 | match |
| @openadminjs/payments | 0.2.0-rc.1 | 0.0.0-stage | 0.2.0-rc.1 | match |
| @openadminjs/nest | 0.2.0-rc.1 | 0.0.0-stage | 0.2.0-rc.1 | match |
| @openadminjs/admin-client | 0.2.0-rc.1 | 0.0.0-stage | 0.2.0-rc.1 | match |
| @openadminjs/prisma | 0.2.0-rc.1 | 0.0.0-stage | 0.2.0-rc.1 | match |

## Consumer guidance

The stable CLI channel is distinct from V2. The V2 runtime registry set is incomplete; do not recommend registry mode or unqualified runtime installs. Source and verified local-archive mode are the candidate testing paths. Presence of a version is not proof that dependency closure installs. In particular core requires resource, and plugin-sdk and nest require core.

## M1 recovery checklist (operator approval required)

1. Re-query registry and verify the original historical archives have not expired. Confirm existing versions match; stop on any integrity mismatch, unavailable response or missing reference archive.
2. Inspect the package-specific trusted publisher configuration and permissions for resource, core and auth. Registry metadata cannot establish why these versions are missing.
3. Review a main-only approved recovery workflow using the original checksummed archives, not a rebuild presumed byte-identical. Select only the still-missing versions; resource precedes core. Never republish existing immutable versions or promote prereleases to latest.
4. After explicit approval, use the approved publication path and verify every exact version, integrity and next tag; then exercise a clean registry-based consumer and generated project. Existing publisher supports selection but its ordinary workflow rebuilds artifacts; review original-artifact recovery before executing.
5. Leave stage placeholders/latest unchanged until a separate stable release is reviewed. Update docs, release notes and llms.txt after actual acceptance.

No npm publication, tag changes, token configuration, or deployment were performed by this audit.

## Read-only recovery preflight

Engineering baseline CI now runs scripts/ai/registry-consumer.mjs against the fresh registry snapshot and original historical manifest. Its recovery.json records the dependency-first still-missing subset, tag drift and registry-smoke status. A successful preflight with blocked-missing or blocked-tags is **not** release acceptance. Once every candidate and next tag matches, it installs exact versions into a fresh temporary consumer, verifies the lockfile and runs the public imports plus CLI help. Full scaffold/database acceptance remains a separate M1 gate. Do not use historical artifact recovery to assert provenance for a different commit; the maintainer must choose a truthful supported publication/provenance path. No publishing workflow is changed by this preflight.

First preflight result: [run 46228609800, registry job](https://github.com/js-senpai/open-admin-js/actions/runs/46228609800/job/141239143090) passed 12 combined tests and reported blocked-missing, order auth → resource → core, no tag drift on the already-matching versions. Actual registry consumer smoke was not run. This confirms the current blocker, not permission to publish.

CLI generation is tested independently of missing runtime packages: CI installs the exact verified public CLI only, generates pnpm/npm/yarn projects with --runtime registry --no-install, and verifies root/dependency pins, aliases, overrides and absent runtime source/archive paths. A passing generation check does not imply the generated project can install or run. Registry consumer lock verification also rejects mismatched nested copies of candidate packages.

Published CLI generation verified in [run 46229824139](https://github.com/js-senpai/open-admin-js/actions/runs/46229824139/job/141242911352): 14/14 policy and recovery tests passed; pnpm, npm and Yarn registry generation-only passed. Runtime install remains blocked on the same three absent versions. No publication performed.

## Source RC2 versus historical RC1

M2-02 changes Nest response/settings policy; its version is bumped to 0.2.0-rc.2 and the CLI bundle to 0.3.0-rc.2. These source candidates are not published. The read-only recovery workflow deliberately continues auditing the original RC1 versions from run 45856669005; registry.json separately records current sourceVersions. A matching historical archive does not validate RC2. Do not publish RC1 as a security fix or promote RC2 before a separate complete release acceptance and owner approval.

M2-03 bumps payments to 0.2.0-rc.2; unpublished CLI RC2 includes updated runtime pins. Payment validation changes are incompatible with previously accepted unsafe input; RC1 registry recovery remains historical and does not ship these fixes.

M2-04 bumps mail to 0.2.0-rc.2. Built-in HTML templates escape placeholders and require HTTPS or loopback HTTP links; raw renderTemplate remains raw text substitution, not HTML sanitization. SMTP preserves address objects and rejects unsupported attachment access. RC2 candidates remain unpublished.

M2-05 further hardens unpublished Nest/CLI RC2 query contracts. New request bounds and stricter scalar/operator/date validation are documented in specs/M2-05-query-boundary; historical RC1 recovery unchanged.

M2-06 changes bundled API lifecycle semantics (unpublished CLI RC2). Lifecycle ctx.prisma is a transaction client; after hooks run before commit and may no longer perform independent external effects. See docs/resource-lifecycle-transactions.md. No runtime dependency or schema version change.

M2-07 hardens the bundled admin BFF contract in unpublished CLI RC2. Only JSON and dedicated file attachments are supported; custom plugin routes returning active HTML or other media need a separate isolated delivery route. No npm publication.

M2-08 adds bounded authentication proxy requests/responses (login 16 KiB/15s; upstream JSON 64 KiB/30s), safe token checks, generic error responses, no-store/no-referrer and defensive OIDC callback validation. Prior BFF test constructor type fixed. Combined CI pending; no production IdP/SMTP/payment acceptance or publication. See docs/m2-security-review.md.

M2-10 bumps storage to 0.2.0-rc.2; unpublished CLI RC2 picks up the new exact version. Historical RC1 integrity recovery unchanged.

## 2026-11-30 release gate checkpoint

At 6351802, [registry preflight](https://github.com/js-senpai/open-admin-js/actions/runs/46400004210/job/141783692282) still reports blocked-missing auth/resource/core. Both dependency audits returned not-clean/exit 1 (82 production and 160 development findings, overlapping scopes). Ordinary PR CI passed 13/13 jobs; release-only audit execution was skipped by design. Release remains blocked. See [M2 acceptance checkpoint](m2-acceptance-checkpoint.md). No publication or promotion.

## 2026-12-12 candidate acceptance checkpoint (not a publication)

Draft PR #49 remains based on 1578f96. It has a clean development graph and two production GraphQL advisories. The separate runtime/consumer probe branch contains the tested GraphQL fix and portable scaffold policy, not yet accepted into the PR. Do not conflate the two heads. ADR 0004 (Node runtime floor) is proposed, not accepted.

| Gate | Observed evidence | Remaining |
| --- | --- | --- |
| Workspace dependency graph | 0 production / 0 development at fd989ec, run 48982158055; strict install at 22.15.0 | Merge into reviewed candidate only after runtime contract approval; re-run exact-head gate |
| Runtime floor | Node 22.15.0 and 24 strict install and CLI/GraphQL tests, run 48980702765 | Align manifests, doctor, generated projects, Docker and CI; review migration |
| Local runtime archives | 13 independently packed; isolated npm install, production audit and smoke passed, run 48981156623 | Exact final archive/provenance and registry verification |
| CLI archive | Checksum, credential preflight, install, version and production audit passed, run 48982158055 | Recheck final archive after template changes |
| Source pnpm | Strict resolution, both audits clean, actual install, SQLite validation and API build, run 48982158055 | Full admin build and installed browser/database matrix |
| Source Yarn | Both audits clean and install passed, run 48982158055 | API build failed on hoisted optional imports; scoped webpack candidate pending |
| Source npm | npm 10.9.2 Arborist crash; 11.6.2 ERESOLVE optional Apollo peer, runs 48981659732 and 48982158055 | Resolve without peer bypass; audit and actual build |
| M2 acceptance | 51 scoped API/GraphQL/guard tests passed, including AC-06, run 48982158055 | Full installed HTTP/BFF, owner/field, provider and concurrency matrix |
| M3 / static site | Prior workspace and Storybook checks are historical | Exact-head admin/browser, accessibility, site checks and reviewed screenshots |
| Registry and release | No new registry acceptance in this cycle | Read-only current registry inventory, approved publication, clean registry install, migration and full release matrix |

The latest webpack probe run 48982999029 failed to load the new regression test because its relative configuration path was wrong. The other 51 API tests and 111 CLI tests passed. Fresh consumers, admin and site checks were not reached. The corrected fixture and separated checks are a new diagnostic candidate, not a passed build. No advisory suppression, runtime publication, tag promotion or main merge. Counts refer to reported audit findings, not proof of absence of vulnerabilities. Historical registry records above remain historical.

### Follow-up: hoisted build and scoped UI acceptance

At b0e0097, run 48983330633/job 150661023706: expected red webpack assertion reproduced; fixed API tests 53/53, CLI 111/111, Admin 155/155 (319 total), typechecks, Storybook and site:check all passed. Fresh pnpm and Yarn both audited clean, installed with scripts, validated SQLite and built resource/API. npm 11.6.2 still failed ERESOLVE despite adding @apollo/subgraph to the isolated fixture. Do not ship that dependency. The new diagnostic tests a flat npm-only GraphQL utils override, preserving the existing exact parent pin and all other security overrides. Workspace lock shows all three actual utils consumers use 12.0.2. This hypothesis is not accepted until npm resolution, audit and build pass. A single existing-job SQLite browser/HTTP smoke is added, using the established disposable harness. Full release matrix and registry verification remain separate gates. No publication or change to accepted Node support.

### Follow-up: installed SQLite and exact registry inventory

Run 48984975597/job 150666235825, f3fea3f: workspace audits clean; CLI 111, API 53, Admin 155 (319 total), Storybook and site checks passed. pnpm/Yarn actual installs, both audits, SQLite schema validation and API builds passed again. npm 11.6.2 flat GraphQL-utils rule still ERESOLVE on overlapping optional Apollo subgraph peer ranges. Next isolated diagnostic removes only redundant exact Nest overrides whose values equal explicit API dependencies, verifies every resolved instance against the original pin and all GraphQL utils against 12.0.2, then requires both audits and build; no accepted dependency policy change.

Installed pnpm SQLite: full build, seed, production HTTP/security regression suite and browser login/cookie/BFF/refresh flows passed; M3 browser journey reached inline title edit, then timed out waiting for empty search results (line 328). Both title and slug are searchable, and the fixture used identical values. Correct fixture with independent slug and verify unchanged slug plus both search paths; exact cause of timeout not independently proven until rerun. No UI/security assertion removed. Full browser acceptance still pending.

Exact registry inventory returned 6 of 14 present (metadata only), 8 missing: resource/core/auth 0.2.0-rc.1, storage/mail/payments/nest 0.2.0-rc.2, openadminjs 0.3.0-rc.2. Present: permissions/plugin-sdk/queue/notifications/admin-client/prisma 0.2.0-rc.1. Presence is not proof of artifact integrity. Publication requires approved release and verified immutable artifacts; do not overwrite an existing version. Node floor ADR remains proposed. Full registry-mode and provider matrices remain required.

### Follow-up: installed shell keyboard regression

Run 48985811587/job 150668888655, 2aaafcf: strict workspace audits clean, CLI 111/111, pnpm fresh audits/install/schema/API build passed. Removing redundant exact Nest overrides advanced npm resolution beyond Apollo, but next-intl/Next now ERESOLVE (overridden Next 15.5.29 vs compatible declared peer range). Diagnostic only: pin direct Next 15.5.29 and next-intl 4.11.0 (audited workspace versions), flatten next>sharp to sharp 0.35.5, remove overlapping Next range override, require all lock instances to match the exact expected versions and both audits before build. No change to accepted generated dependency policy.

Installed pnpm SQLite browser passed corrected old-title/slug search, inline edit, retry, bulk actions, reorder, mobile navigation/focus, global search hit and screenshot. Timeout at line 404: Escape left populated Search workspace dialog open. Candidate captures Escape at the dialog boundary, prevents native search-input default, respects composition, uses existing modal state/focus cleanup. Unit red/green and installed browser rerun pending. Viewer and final logout still unverified. No security policy change, publication, or accepted Node floor change.

### Follow-up: npm peer compatibility candidate

Run 48986471021/job 150670995669, e7a8c47: strict workspace audits, Admin Escape red/green/typecheck/tests, CLI and fresh npm/pnpm consumer steps succeeded. Browser acceptance still running when recorded. The verified npm fixture policy is moved to the CLI template and applied before manifest writes; all unrelated overrides retained. Generated npm acceptance now checks manifests and lock without modifying the scaffold. Node 20 retirement remains proposed, registry and exact artifact gates remain open.

Final result of run 48986471021/job 150670995669: completed overall failure solely at installed browser viewer login URL timeout (line 419), after Escape/focus and global result navigation passed. Admin 156/156, CLI 111/111, npm/pnpm audit exits 0 in both scopes, npm exact lock pins verified, both source API builds passed. Actual login response not recorded; shared default login limit is 5/60 seconds, so rate limiting is a hypothesis, not confirmed. New smoke records only HTTP status, and only on observed 429 verifies generic throttle error/no cookies, waits bounded Retry-After (60s fallback), explicitly retries once. No product rate-limit change. Other failures remain fatal; no full browser acceptance until rerun.

### 2026-12-12 — generated npm and installed SQLite passed

Run 48987187106, job 150673279816, f721d33: workspace audit prod/dev clean, CLI 112/112. Fresh unmodified CLI-generated npm and pnpm profiles passed both audits, exact npm lock pins, script-enabled install and API build. Installed SQLite HTTP and full Chromium journey passed, including viewer permissions and final logout/revocation. Viewer login returned 429, after the real throttle window returned 200; no session cookies issued on throttled login (assertion passed). Entire job failed solely because the red CLI test ran before sync-template and hit ENOENT; green regression and all actual consumers passed. Correct the red fixture by synchronizing template first. Do not repeat unchanged source/browser/npm/Yarn diagnostic profiles in this iteration; full final release matrix stays mandatory.

Next diagnostic: existing disposable V1 SQLite baseline + migration script and provider schema checks; three added upgrade/checksum negative regressions; fresh CLI/runtime archives and SBOM/consumer audits, then install CLI tarball, migrate generated SQLite scaffold to local external runtime tarballs and run the complete HTTP/browser smoke. All candidate packages are local only; current registry inventory 6/14 unchanged, no publication or approval of Node floor. This job does not establish PostgreSQL/MySQL or public registry-mode acceptance.

### Verified local release candidate — 2026-12-12

Run 48987832896/job 150675294425 at 997cd77 completed successfully. Expected original npm regression failed with assertion, corrected CLI 115/115 passed; legacy SQLite migration preserved custom schema/data/native JSON and revoked obsolete credentials; all provider schema checks passed. CLI checksum/credential preflight and SBOM, all 13 independently packed runtime packages and isolated consumer audits passed. Actual installed CLI tarball migrated the disposable SQLite project to external runtime archives, both scaffold audit scopes passed, source-free runtime build and complete HTTP/Chromium journey passed (viewer 429 then 200 after the real throttle window). Artifact 16622337998, ZIP digest SHA256 7b29a70666d9f1848a88f627e92451e581f5a6ee68368ac5ffddc8a9620df334 verified after download. Archive package versions remain candidates, not published or approved. Prior unmodified generated npm/pnpm and Yarn evidence is retained.

Next probe reuses the exact prior artifact via run-id 48987832896, verifies all 14 archive checksums and compares SHA-512 against exact registry metadata (missing or mismatched versions are release blockers, never overwritten). Registry inventory is read-only; missing/mismatch are reported rather than conflated with test failure, unknown metadata fails closed. Sequential PostgreSQL 16 and MySQL 8 legacy migrations plus actual CLI-archive fresh projects, strict install/audits, schema/seed/build, CRM dry run and existing full HTTP/browser smoke on loopback-only disposable DBs. Both provider steps run independently in one bounded job; no repeat packaging or SQLite. Full ordinary release gates remain unchanged. No accepted Node runtime floor, registry publication or main merge.
