# RC2 coherent artifact rehearsal

Date: 2026-12-12. M1-02 AC-05. Base: bc39557bf129bf524d8f20ea2f9840c68d1f617a. One executor, release engineering and review roles.

## Actual local evidence (not a release build)

Reference artifact 16622337998, run 48987832896, ZIP SHA-256 7b29a70666d9f1848a88f627e92451e581f5a6ee68368ac5ffddc8a9620df334 rechecked. Node 22.16.0, npm 10.9.2. In a temporary directory, retain the 12 unchanged runtime tarballs byte-for-byte. Repack only Prisma and CLI using npm pack --offline --ignore-scripts on the historical archive contents with the reviewed version-only edits. No dependency install, no actual compilation, no publish. Exact member-content comparison confirms identical file sets and only these changes:

- Prisma 0.2.0-rc.2: 16 files, only package/package.json changed. SHA-256 344c83ff502f7fb0ff8c79e3bf28f1036c0c9758b4ecd4c64ec0269e57034c03.
- CLI 0.3.0-rc.2: 336 files, only package/template/packages/prisma/package.json and package/template/runtime-versions.json changed. SHA-256 188eefe1afa09e6864a08e51b49a61aff12d56818c1759d8a5cdc67128d894a9.

Recomputed local manifest/checksum sidecar; do not copy old SBOMs or approval evidence to the changed archives. Actual candidate verifier accepts the 14 coherent archives. Original archive set still accepted against original identity fields; mixing old CLI with new runtime set fails. The reference ZIP and original tarballs were not modified. All expected version fields come from the previously verified tracked identity fixtures, not a full checkout.

For each of postgresql, mysql, sqlite: import the actual Prisma archive module, compose schema and compare against the original source snapshot byte-for-byte; correct provider recognized. In a disposable copy of the CLI template, call the actual compiled runtime migration module (not the CLI executable), verify dry-run leaves runtime source intact, apply successfully, verify all 13 copied runtime tarballs, exact Prisma version and backup presence. This checks schema composition and migration of package sources, not SQL migrations, actual DB connections, pnpm install, Prisma validation, browser tests or resolved dependencies.

## Additional regression

Spec c620136; RED 8/9 passed, missing expected exception for stale source identity despite correct runtime map. GREEN 20/20 tests across registry-integrity, candidate-registry and provider-archive-check. Source/test Git blobs e842059e77b2e9ca1afd46c573d810e4ba1802e0 and f9983b8dfac4ad2485e5b0ed266e2b399e186ccf exactly match tested local files. Candidate verifier checks all 13 bundled source manifests by bounded reads, as well as tracked identities, runtime tarballs, CLI checksum and bundled version map. Real coherent set rechecked after change (14/14). No workflow change.

## Review and release gates

This is a coherent packaging rehearsal, not a newly compiled, provenance-backed release artifact. Do not distribute or publish these rehearsal files. Full fresh build, frozen install, SBOMs, audit, exact registry integrity, PostgreSQL/MySQL/SQLite actual installed acceptance and Node support decision still pending. Local clone DNS fails; pnpm and Docker unavailable. Existing provider diagnostic workflow correction remains blocked. The historical provider probe points to the old candidate and must not be used as proof for new bytes. Submit the accumulated changes as a draft review PR targeting the experimental branch (not main); existing draft checks are limited by existing CI policy. Do not mark ready/merge or publish without review and authorization. No bypass of workflow restrictions. The old artifact remains usable until expiration for historical evidence only.
