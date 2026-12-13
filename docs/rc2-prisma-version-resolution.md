# RC2 Prisma immutable version conflict — resolution checkpoint

Date: 2026-12-12. Scope: M1-02 AC-05. Base: 57c2042baaff0139eb5bd18124d6ea59a5d3824e. Roles: release implementer and adversarial reviewer (one executor).

## Decision

The historical candidate archive 16622337998 has a Prisma 0.2.0-rc.1 checksum different from the existing public version. Preserve published bytes and historical evidence. Select Prisma 0.2.0-rc.2 on a separate candidate branch; exact-version public registry URL https://registry.npmjs.org/@openadminjs%2Fprisma/0.2.0-rc.2 returned HTTP 404 on 2026-12-12 through remote HTTP extraction. Recheck before any authorized release; absence is not publication authorization. No public API, schema, migration or Node support change.

Reviewed tracked root, three apps, seven examples and fifteen package manifests. None of the other manifests references @openadminjs/prisma. The lockfile has a dependency-free packages/prisma importer and no @openadminjs/prisma pin; no lockfile edit needed for this version-only change (frozen install still NOT RUN). The runtime packer and CLI sync derive versions from tracked manifests. Historical baseline/registry evidence intentionally retains old versions. The unpublished CLI retains its candidate version 0.3.0-rc.2 and must be rebuilt.

## Evidence

- 031f749: only the Prisma version in packages/prisma/package.json changed. Git blob 1346c0c167ebcc9069f387e48ce087c8ed204485 matches the local tested version-only manifest.
- TDD: actual historical artifact fails the new version assertion before the version update; after the update, inventory selects 0.2.0-rc.2 and rejects the old runtime artifact. The old artifact is still accepted against the old tracked inventory.
- Rehearsal: actual historical CLI source snapshot's Prisma package manifest matches the original tracked blob; Git compare 997cd77..57c2042 shows no Prisma source changes. All source and schema file bytes match the historical packed archive. On Node 22.16.0/npm 10.9.2, pack only Prisma in a temporary staging directory using npm pack --offline --ignore-scripts (reuse historical packed manifest with new version, dist/schema and LICENSE). The rehearsal tarball passes existing member/credential/identity verification, with the same 16-file set; only embedded package.json differs. SHA256 344c83ff502f7fb0ff8c79e3bf28f1036c0c9758b4ecd4c64ec0269e57034c03. This is not a CI-produced release artifact.
- Candidate verifier regression: an old CLI may retain the same CLI version while carrying stale bundled runtime versions. RED: two new tests failed with missing expected rejection/exception (6/8 passed). GREEN: 19/19 across registry-integrity, candidate-registry, provider-archive-check. New source/test blobs 7295bb42000d2e67574d6edbe9eda4a90e820703 and 9810f4dfa293a1262e8ae8c382ebc694a0591db8 match local tested bytes. Check exact bundled inventory by reading bounded tar member without extracting to disk; absent, malformed, missing, extra or stale versions fail before any registry request.
- Real archive negative test: temporary copy of historical runtime set with only the new Prisma rehearsal tarball and updated manifest, combined with original CLI archive, is rejected with CLI runtime version inventory mismatch. Old historical set still verifies against old manifest identities. No original artifact bytes modified.

## Remaining gates

Do not promote the rehearsal tarball or substitute it into a previously approved artifact. Regenerate the CLI template and rebuild the coherent candidate using the reviewed release job, verify all 14 resulting archive identities and exact public registry metadata, run frozen install, package consumers/audits and actual PostgreSQL/MySQL/SQLite acceptance. The prior CI workflow correction remains blocked and was not changed; the existing provider job is bound to the historical artifact, not this new candidate. No full build, actual database/browser run, publication, merge, deployment or Node floor change. Local pnpm/Docker absent; clone DNS unavailable. No manual CI runs; keep the original inventory branch and new version branch distinct until review.
