# Runtime migration deletion conflicts — M1-02 AC-08

Date: 2026-12-13. Base: 9cc3201008bd3434303a320d52ca89657c14fbe0. PR #54. One executor, implementer and reviewer roles.

## Finding and behavior
The runtime converter previously compared only existing local entries. Deleting a bundled source file, subtree or entire package could therefore be treated as unmodified, silently replacing the deleted functionality with the external package. File/directory substitutions could also throw a filesystem error rather than report a conflict; dangling package-root symlinks were treated as absent by existsSync.

Compare the union of local and expected names recursively, with lstat type checks before reading files. Report missing paths and file/directory substitutions as conflicts; stop before changes unless the existing explicit accept-local-runtime flag is supplied. Keep generated-output exclusions and intentional absence of scaffold .env.example files. Reject live/dangling runtime-root symlinks and non-directory roots even with acceptance. Keep the existing explicit backup, manifest rewrite and rollback path and initial fresh-project mode. No DB operation or install. A backup preserves the actual remaining source, not a reconstruction of deleted files. This is a private local project operation, not protection against concurrent hostile filesystem mutation.

## Evidence
- Original source Git blob ea8bf46df2f3eeb78565ce6e3661e1753af5d28d exactly reproduced locally.
- Local RED: 5 failures / 7 tests (missing files, absent package, file/directory substitutions, dangling symlink and non-directory root). GREEN: 7/7 using Node 22.16.0 --experimental-strip-types --test, with only the Vitest test import and local TS import path adapted to the Node runner. Final source/test blobs ad0ffa45b22f72e52baf2029d469ef5c70e57f4a and b34ea71da677f783e2d3a813698a2be27fcaeb4b match the repository files. The symlink case is skipped on Windows because of permission requirements; executed on local Linux.
- Rechecked original ZIP SHA-256 7b29a70666d9f1848a88f627e92451e581f5a6ee68368ac5ffddc8a9620df334. Extracted the historical CLI template to a temporary folder and exercised the updated TS converter against a disposable copy (excluding .env.example as the generator does). Unchanged source had zero conflicts; deleting packages/prisma/schema/modules.json produced exactly that conflict and blocked apply without manifest edits or backup creation. Explicit acceptance moved remaining sources to backup and preserved the deleted-file absence. Not execution of the installed CLI or a fresh RC2 archive.
- Full Vitest CLI suite, TypeScript workspace check and installed candidate acceptance NOT RUN locally (pnpm unavailable). New tests are in the existing CLI Vitest suite; draft CI pending. Prior run 49077672460 and policy run 49077672458 at the base were green, including 37/37 offline regressions; they do not verify the new change.

## Remaining gates
CLI 0.3.0-rc.2 must be freshly rebuilt; historical archive evidence does not transfer to new bytes. No Node runtime contract change, workflow change, npm publish, merge or deployment. The existing Node floor decision and full release acceptance remain open.
