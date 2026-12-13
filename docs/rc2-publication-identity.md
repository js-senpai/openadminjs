# RC2 tracked runtime publication identity — M1-02 AC-10

Date: 2026-12-13. Base 6cc35148e8a5474eeac3f9c734f6fef0da446f4d, PR #54.

## Scope and review

The candidate registry preflight already checked tracked versions and advertised Node engine metadata, but the existing manual publication entrypoint called artifact-only verification. A complete historical set could therefore pass its local integrity checks even when the tracked inventory had advanced. Extract the shared verifyTrackedRuntimeArtifacts(root, directory) helper and require it in both entrypoints. The publication script derives the checkout root from its module URL. Every runtime archive must match the tracked package version and CLI engine before the existing dependency-closure and exact registry integrity plan. Historical artifact-only verification remains available for evidence/recovery; no alternate publication route. Existing workflow, approval, dist-tag, checksum, archive member, credential scan and registry gates remain unchanged. This is identity/metadata agreement, not proof that an archive was built from a particular source commit or proof of dependency engine compatibility. Private immutable artifact directories remain required; no claim of transactional multi-package publication.

## Executed evidence

- Reused local copies of the four original tracked files, verified their Git blob hashes against the base. RED: candidate-registry tests 12 passed/3 failed because the shared verification helper was missing. GREEN: node scripts/test-release.mjs --workspace on Node 22.16.0, 45/45 passed. New tests exercise the runtime-only gate without a CLI tarball, older complete set with correct SHA-256, stale/missing engine with correct SHA-256, and continued historical artifact-only verification.
- node --check scripts/publish-runtime.mjs passed. Final tested Git blobs: runtime-artifacts a483c42d039ae177559719d7f166466aef885084; candidate-registry 697f794ff444cbd895db2b5ab9f1ebaaafab7001; tests 92d671c3d14df6ffb5cbe09337a7de7a1adc70aa; publication entrypoint 83553531b8acdb9df62fbe989b505569f1f0991c. Read-back commit results match.
- Historical ZIP SHA-256 rechecked: 7b29a70666d9f1848a88f627e92451e581f5a6ee68368ac5ffddc8a9620df334. Shared verification passed 13/13 real historical runtime archives using a disposable copy of matching historical manifest identities and >=20. Changing only that copied Prisma identity to 0.2.0-rc.2 rejected the historical archive set (Candidate runtime version mismatch: @openadminjs/prisma). Artifact-only verification still passed 13/13. No original archive modified.
- Agent run 49083439104 passed at the base; CI 49083439169 was queued when inspected. New exact-head CI and fresh artifact build not yet verified.

No real publication, no registry lookup in these tests, no workflow edit, dependency or package version change, Node contract change, main merge or deployment. Actual publication entrypoint not executed; its shared local verifier was tested and the entrypoint syntax and call order reviewed. Full installed release acceptance remains pending. ADR 0004 is still proposed.
