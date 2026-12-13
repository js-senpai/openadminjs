# RC2 offline release regression suite — M1-02 AC-07

Date: 2026-12-13. Base 4a6e5f5d1f6dece7356398ed14930143cd1e3260, PR #54.

## CI before this change

Run 49010766506/job 150749255363 at the base commit passed frozen pnpm install, lint, typecheck, workspace tests, additional runtime contracts, PostgreSQL integration, backup restore, concurrent sessions, Redis/PostgreSQL queue checks, build, security check and E2E. Agent checks run 49010766517/job 150749169706 passed. Draft packaging, installed runtime, database and CLI matrices were skipped. The new standalone release regression files were not invoked by that workspace test command.

## Integration

The ordinary root pnpm test now runs the offline release suite before the unchanged resource build and recursive workspace tests. pnpm test:release explicitly runs every suite; Linux workspace mode also runs all suites. Non-Linux workspace mode prints a notice and runs the portable subset; archive fixtures need GNU tar and symlink support, so use Linux for the full release gate. Full mode never automatically excludes archive tests. No new dependencies, workflows or network calls. Check every listed mandatory file is a regular file before launching Node's runner: a missing explicit file was experimentally observed to be silently omitted by Node 22.16.0.

## Evidence

Recreated the exact 15 existing source/test/fixture files in a temporary directory from connector reads; verified Git blob hashes against the existing branch. On Node 22.16.0, all 33 existing tests passed. Runner tests RED missing module, then GREEN 36/36. Temporarily moved the mandatory runtime-release-plan.test.mjs file: unguarded runner returned 0, demonstrating the gap. Added a regular-file check and negative tests; RED missing export, GREEN 37/37 for node scripts/test-release.mjs --workspace and npm run test:release (temporary package.json with the exact new script, not a full workspace). Removing the required file now exits 1 with the missing-file diagnostic; restored fixture afterward. Invalid argument also returned 1 in the first runner implementation. Linux selection and non-Linux selection were tested as pure function inputs, not on actual macOS/Windows. Final runner/test Git blobs: 211cae3098b8ad28117180799e744f41c3bdebdf and b01299f582e3d50397d4c2ff1d3e100a19ea560a. Root package scripts updated without changing dependencies/lockfile.

Full pnpm test and frozen install on the new head NOT RUN locally (pnpm absent and git DNS failure). Automatic draft checks pending. No manual CI run, release workflow edit, publication, merge, deployment or Node contract change. This offline suite is not the real installed-candidate acceptance. Owner approval for ADR 0004 and authorized correction of the blocked provider workflow remain outstanding.
