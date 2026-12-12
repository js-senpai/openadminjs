# RC2 actual archive and registry acceptance — 2026-12-12

## Results
Downloaded GitHub Actions artifact 16622337998 from successful run 48987832896 (997cd77). The ZIP SHA-256 matches the Actions artifact metadata. The existing read-only candidate verifier accepted all 13 runtime tarballs and the CLI tarball against the name/version fields retrieved from the tracked manifests at 57d4667. The local test harness contains those identity fields, not a full repository checkout. Node.js 22.16.0; 16/16 registry and provider preflight tests rerun successfully. The committed verifier sources match the local Git blob hashes.

Imported the actual downloaded CLI's bundled dist/runtime-mode.js (Node built-ins only) and exercised dry-run and apply on a disposable copy of its bundled pnpm template. Dry run left the source intact, apply removed the copied runtime directories, the provider preflight verified all 13 copied archives and the source backup was present. No CLI executable, dependency installation, DB, or browser was invoked in this test.

Public exact-version npm metadata was read through a remote HTTP extraction tool (local DNS and web fetch unavailable). Four initial timeouts were resolved by a retry. All 14 versions received either 200 metadata or 404; the 6 successful responses contained the exact package names, versions, and SHA-512. See rc2-archive-registry-evidence.json for raw integrity values, HTTP observations and artifact identity. This is a dated read-only observation, not an installed consumer test or an invocation of candidate-registry.mjs against the network.

- Match (5): permissions, plugin-sdk, queue, notifications, admin-client (0.2.0-rc.1).
- Mismatch (1): prisma 0.2.0-rc.1. The existing immutable registry bytes differ from the candidate.
- Missing (8): resource/core/auth 0.2.0-rc.1; storage/mail/payments/nest 0.2.0-rc.2; CLI 0.3.0-rc.2.

## Release decision
Registry readiness is false. Never overwrite, unpublish, or attempt to reuse the conflicting published Prisma version. A new reviewed version and exact candidate rebuild are required if the local Prisma bytes are retained; confirm the new version is available before selecting it. No other packaged runtime's direct dependency map references Prisma in the actual runtime-manifest.json, but CLI bundled versions, source scaffold, workspace/lockfile, documentation and any non-runtime consumers must be reviewed when bumping. Revalidate all affected artifacts and dependencies, do not treat historical hashes as evidence for a rebuilt candidate. Preserve the known successful artifact before expiry (2026-12-19 14:55:28 UTC) through authorized retention if necessary.

The reference provider workflow still fails before its PostgreSQL/MySQL steps because it expects a generated CLI template at clean checkout. That earlier blocked workflow edit remains unresolved; no alternative write was attempted. No workflow run, publication, deployment, Node support change or merge was performed. Actual provider database acceptance, installed runtime graph, and final security/release gates remain outstanding.
