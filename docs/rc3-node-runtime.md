# RC3 Node runtime migration — AC-11

Owner approved retirement of Node 20 on 2026-12-13 (ADR 0004). RC3 branch starts at verified RC2 head 993b0fafbe95420ad0e64c8214b068795bd1b865. Keep the RC2 branch and published bytes intact.

## Contract and migration

- Use the latest patched Node 24 LTS (recommended), or a supported patched 22.x release no older than 22.15.0. Node 20, odd majors and Node 26 are outside this contract.
- Existing projects: back up source and database, review project-specific engine requirements and deployment image, upgrade Node in local development, CI and hosting, reinstall from the existing lockfile with the appropriate package manager and rerun tests/build before adopting the new CLI/runtime versions. Review the existing managed upgrade dry-run and runtime migration conflict report; never replace project-owned schema/migrations automatically. Do not treat previous versions as security-supported rollback targets.
- All thirteen runtime package versions advance to 0.2.0-rc.3; CLI advances to 0.3.0-rc.3. The private workspace root's historical version remains unchanged. Workspace link dependency specifiers and security overrides are preserved. Generated runtime and CLI archives must be rebuilt from this source; never reuse historical RC2 acceptance for new bytes.
- Public support claims require strict installs at exact 22.15.0, patched 22 and 24; static lockfile analysis found an optional win32/ia32 Sharp variant requiring Node 20, so 32-bit Windows is not claimed. Retain pinned Node 22 Docker image pending exact image/engine acceptance; do not replace its digest speculatively.

## Evidence and pending gates

Local Node 22.16.0: mirrored original major-only predicate test red (2/3 passed); corrected boundary predicate green (3/3) via node:test type stripping, adapting Vitest import/local TS path and using disposable manifest fixtures. Exact source blob c68dd24a03db8ccf911c086d1a24b66c941631a2; test blob 4c71cc87c7a05cf380ec67f8cc19448ccee35013. Added createProject no-write and doctor boundary Vitest assertions, not run locally. No full workspace installation (pnpm unavailable). Tracked workspace dependency edges remain workspace:* or workspace:^, no dependency graph change proposed; frozen install must confirm lockfile consistency. CI matrix, new candidate pack/installed acceptance, dependency audits, provider/browser and CodeQL scans remain gates. No npm publication, promotion, main merge or deployment authorized by this implementation.

## RC3 source/archive engine consistency follow-up

Previous RC3 draft CI at b2b03a0 passed ordinary workspace checks ([run 49085068977](https://github.com/js-senpai/openadminjs/actions/runs/49085068977)); deferred matrices remain unexecuted. All thirteen tracked runtime manifests were read and confirmed at 0.2.0-rc.3 with the accepted exact engine range. Packaging formerly stamped the CLI engine over runtime manifests without rejecting source drift; candidate verification also checked archive engines but not bundled runtime source engines.

A shared release inventory rejects missing or unequal runtime engines before packing, template synchronization or tracked-artifact verification. Candidate preflight rejects bundled runtime source engine drift before any registry lookup. Existing independent version behavior is preserved. The portable release test suite includes a new engine test covering all thirteen packages and four invalid metadata forms each, with a hypothetical coordinated future contract fixture.

Local Node 22.16.0 isolated fixture regression: RED 0/3 (missing shared release inventory), GREEN 3/3. The base inventory blob matched the checked-out source identity; new inventory blob e38e315d8c8ea8265e4314787a0b11e5003e009e and test blob ea9f78a13f688f7cb33c424c60b500587a3c5b30 were locally checked. Added candidate archive regressions have not been run locally; GitHub draft CI must verify the integrated change. Local Git DNS and pnpm unavailable. No new workflow, dependency, publication, release approval, or main merge.

## Fresh external-runtime provider matrix

The ordinary database matrix installs source-mode scaffolds on all three providers; the external-runtime job previously covered SQLite only. Keep both acceptance modes. Extend the existing non-draft external-runtime job to PostgreSQL, MySQL and SQLite, reusing the same freshly packed CLI and thirteen runtime archives. Validate complete archive identity against tracked source before installing the CLI; verify copied archive bytes, exact pins and absence of source aliases before installing the generated scaffold. Use strict engine installs, disposable loopback databases with bounded readiness and provider-specific evidence names. Preserve existing schema, seed, build, audit gate and browser checks; also check the CRM dry run. Draft scheduling remains two runner jobs; full acceptance increases by two provider jobs only.

This is a proposed CI correction, not evidence of a passed provider matrix. No historical artifacts, publication or release tags are involved.

### Initial full-matrix policy failures

At 1bda179, [Windows policy job 150991037908](https://github.com/js-senpai/openadminjs/actions/runs/49085866331/job/150991037908) failed CI economy job extraction (three tests) because checkout uses CRLF. [Linux policy job 150991038235](https://github.com/js-senpai/openadminjs/actions/runs/49085866331/job/150991038235) failed container pin validation on two shell commands ending in "$IMAGE". The existing validator intentionally rejects that indirection. Normalize line endings in the test reader and job extractor; use the existing exact PostgreSQL/MySQL digest literals directly in the two commands, removing the redundant image matrix values. Add regression checks for CRLF extraction and the unchanged digest validator, including rejection of variable-based images. No relaxation of security checks, additional jobs or package changes. Full matrix must run on the corrected head.

## Coverage tooling isolation candidate

On da48914, [coverage job 150991531522](https://github.com/js-senpai/openadminjs/actions/runs/49086015022/job/150991531522) completed frozen install but failed in the temporary npm coverage tooling install with "Cannot read properties of null (reading 'edgesOut')". Coverage was not collected. Both subsequent workspace audit scopes nevertheless returned exit code 0 and zero advisories; these results belong to da48914, not a later candidate. The Windows policy job and strict Node 24 CLI job passed on that head.

The isolated fix uses the already installed pinned pnpm 9.15.0, a new runner-temp directory with a private standalone manifest, exact versions matching installed workspace Vitest, engine-strict resolution, disabled lifecycle scripts and an explicit public registry. Check both installed package versions before linking the coverage provider. Preserve the workspace manifest/lockfile guard, all coverage commands and both audits. No project dependency or lockfile edits. Add a static CI regression for the new isolation contract. The resolver change is a remediation hypothesis, not a proven successful coverage run.

Keep this candidate on a separate branch while da48914 acceptance runs finish; integrate remaining corrections in one batch to avoid cancelling expensive successful or in-progress jobs. No publication, tags, deployment, or merge to main.

## Fresh registry collision gate

At da48914, all three strict CLI matrix jobs (22.15.0, patched 22 and 24) and both agent policy jobs passed. CodeQL diagnostic job 150991527892 completed without printing any result records. The independent runtime archive job 150991599466 passed and packed thirteen packages. PostgreSQL legacy migration passed; other matrix jobs were still running when observed.

The existing historical registry baseline is not current-candidate evidence. Add a read-only prepublication mode to candidate-registry.mjs, retaining its strict default behavior. The new collisionCheckPassed field is true only when every exact archive identity is either absent in the public registry or already has the identical SHA-512 integrity. Missing versions remain registryReady=false; any mismatch or unknown result fails both modes. Add regressions for all-missing, all-matching, mixed and ambiguous/collision statuses. Run once in the existing SQLite external-runtime job using both artifacts from the same CI run, before CLI install, and retain the JSON in the smoke-results artifact. No additional job or registry write; no publication authorization, no postpublication consumer claim. Recheck registry immediately before any authorized publish, since the preflight is only a snapshot.

This change is staged with coverage tooling on the separate correction branch while da48914 jobs finish. Static inspection only; execute the existing release regression suite and the complete CI after integration.

## CLI publication ordering guard

The existing manual CLI workflow verified only its own archive before invoking npm publish, despite offering registry-mode generation with exact runtime pins. Extend it to download the same-run runtime artifacts and invoke a fresh read-only registry preflight immediately before publishing. All thirteen runtime versions must already exist with matching integrity. A missing CLI version may be published only after that check; an identical already-public CLI exits successfully without republishing or changing tags. A CLI collision, unavailable registry response, missing runtime or differing runtime bytes blocks publication. Preserve the explicit owner approval/main branch guard, provenance, prerelease tag selection and historical documentation-only patch unchanged. Rebuilding artifacts in a subsequent workflow may cause integrity mismatches; those must block rather than be bypassed. No new jobs or credentials. This guard is staged with the other RC3 corrections; it has not performed publication or a network-enabled verification.
