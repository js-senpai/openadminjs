# M1-03 — Canonical npm provenance metadata

## Problem and evidence
Runtime publication run 49104670636 failed twice on resource with registry E404 after successful provenance signing and release validation. Packed runtime manifests and the CLI manifest still reference the historical redirected repository. npm requires exact repository URL matching (https://docs.npmjs.com/trusted-publishers/). External trust settings are not verified; the metadata correction is necessary, not proven sufficient.

## Scope and public contract
- AC-01: The CLI manifest and runtime packer use the canonical `git+https://github.com/js-senpai/openadminjs.git` repository URL; CLI issue metadata points to the canonical repository. Regression test runs in the portable release suite.
- AC-02: Before publication, require newly built checksummed archives, exact-version collision checks and verified runtime dependency order. Any mismatch or unknown registry response blocks publication. Existing immutable versions must not be overwritten.
- AC-03: Document the correct owner-side trust tuple, failed attempts and required verification; preserve manual approval, OIDC, provenance and prerelease next tag. No credentials or settings changes in this patch.

## Non-goals
No product functionality, engine, dependencies, publication, stable promotion or security policy changes. Keep the failed candidate artifacts for investigation; do not treat old CI acceptance as acceptance of rebuilt bytes.

- AC-04: Current-candidate verification rejects a missing, redirected or wrong embedded repository URL, type or package directory in any of the thirteen runtime archives and CLI before registry access or publication. Historical checksum verification remains compatible. No assertion that metadata validates the external OIDC binding.

- AC-05: Runtime publisher checks exact immutable identity and transitive dependencies immediately before each write, then confirms public SHA-512 integrity before advancing. Only missing metadata after an acknowledged write may receive bounded read-only retries. Unknown/collision/unverified write stops the sequence; never automatically retry publication or mutate existing tags.

- AC-06: Every manual publishing job rejects unsupported or malformed Node/npm runner versions before archive publication or bootstrap. Direct OIDC requires Node >=22.14.0 and npm >=11.5.1; staged publication requires Node >=22.14.0 and npm >=11.15.0. Keep consumer Node engine contract, manual dispatch and trust settings unchanged.

- AC-07: Acknowledged successful writes may remain absent in public npm metadata for minutes. For future release runs, allow at most ten reads and 179 seconds of cumulative scheduled backoff on missing only, with bounded lookup timeouts and progress logs. Mismatch, unknown metadata or a failed write still stops immediately. No automatic republish, new credentials, package changes or tag mutations. Preserve the ongoing RC3 exact main source and verified archives.

- AC-08: Workspace and generated-scaffold release audit summaries expose only the existing sanitized, sorted, deduplicated package names, never raw advisory titles, URLs, paths or stderr. Both scopes run and non-clean/unavailable outcomes remain blocking. Incident: CLI publication run 49793578793 was blocked by moderate findings; no publication acknowledged.

- AC-09: Address GHSA-rfgr-cjwv-66j6 by updating semver 6.3.1 to 6.3.2 and 7.7.4 to 7.8.6 with major-specific pnpm/npm overrides, explicit parent-scoped Yarn Classic resolutions and exact registry-integrity lockfile entries. Never force a cross-major upgrade. Verify generated manager policies, frozen install, all clean release audits and immutable runtime archive hashes before publishing CLI. Runtime versions and existing dist-tags stay unchanged. If archive hashes differ, stop; no overwrite or gate bypass.

- AC-10: Prevent unrelated Microsoft Ubuntu Noble APT feed failures from blocking Chromium installation on disposable GitHub-hosted Linux runners. Isolate only exclusive matching regular source files temporarily, preserve all Ubuntu sources and signature verification, run pinned Playwright install with dependencies, restore sources on normal success or failure. Mixed or ambiguous sources remain untouched; move/installation/restoration errors fail the job. All actual browser and provider smoke tests remain mandatory. No package or runtime version changes.

- AC-11: Public release documentation distinguishes accepted RC3 from the older stable channel and the proposed stable release, cites exact acceptance evidence, retains preview and opt-in limitations, and does not imply npm/Yarn generation-only is full installed acceptance. Static site checks enforce the updated factual boundaries without removing existing motion, accessibility, SEO or anchor assertions.

- AC-12: Run a bounded read-only public RC3 npm/Yarn SQLite diagnostic against the exact successful main release reference 49801375326 and verified archives; require exact root and nested runtime lock integrity, fail-closed clean production/all audit before lifecycle scripts, immutable lock, actual install/schema/build and unmodified generated manager start with existing HTTP/browser assertions. Both profiles run independently after setup. No repack, publication, credentials, production data or pnpm matrix rerun. A failed profile remains a stable blocker; do not claim support from generation alone.

- AC-13: Correct confirmed sequential npm workspace start/dev by launching the two existing workspace scripts concurrently without shell interpolation or a new dependency; propagate unexpected child exit and handle termination. Keep pnpm behavior. For the Yarn /404 useContext incident, test the narrow React/ReactDOM 19.2.5 alignment hypothesis (already accepted pnpm lock versions) and log app/Next resolution identities. Use an unpublished freshly built source CLI with immutable verified public RC3 runtimes; require original full audit/build/browser checks on both managers. Do not claim a Yarn root cause until observed or publish changed RC3 bytes.

- AC-14: Prepare coordinated stable CLI 0.3.0 and thirteen runtime 0.2.0 source manifests without changing dependency/engine contracts or the immutable published RC3. Include manager lock and launcher regressions in mandatory release tests. Generated inventory and packed exact edges must follow tracked manifests; full ordinary CI, release-only validation and exact stable consumer acceptance are required independently of RC3 evidence. Publication, latest changes and integration require explicit owner approval.

- AC-15: Full main-only public registry acceptance with installed_provider=all must verify exact successful same-head artifacts and run the existing pnpm three-provider matrix plus npm and Yarn SQLite from the verified public CLI, never a source candidate. Retain per-manager logs/screenshots, enforce existing strict lock, install, audit and browser gates, record the actual reference run and installed CLI version. Partial provider selections are diagnostics, not full stable acceptance. Retire the automatic historical RC3 source probe trigger. No new publication permissions or tag mutations.

- AC-16: The read-only registry workflow guard recognizes actual npm publish/stage/dist-tag command tokens, including whitespace-separated arguments, without falsely matching the published consumer mode. Continue refusing write permissions and release gate invocation. Positive and negative regression fixtures plus the actual workflow assertion are required; no runtime or workflow permission changes.

- AC-17: The full registry acceptance workflow must have a valid quoted YAML dispatch description. Preserve exact-head read-only verification and five-profile acceptance. Regression checks the quoted mapping delimiter; actual GitHub dispatch registration and full public run still required.
