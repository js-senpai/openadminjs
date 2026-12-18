# Store QA release plan

This plan covers the coordinated release containing stacked PRs #70, #71 and #72. Owner authorization to merge the stack and publish through the official workflows was given in the task conversation.

## Candidate and gates

- Runtime archive conflicts: bump `@openadminjs/plugin-sdk`, `@openadminjs/mail`, `@openadminjs/payments`, `@openadminjs/nest` and `@openadminjs/prisma` from `0.2.1` to `0.2.2`.
- CLI archive conflict: bump `openadminjs` from `0.3.1` to `0.3.2`.
- Keep the eight runtime packages whose exact CI candidate archives match npm at `0.2.1`.
- Run each PR's required CI with the candidate inventory in place. The exact archive preflight must report no mismatches or unknown registry results; installed scaffold and browser/database checks must pass.
- Mark and merge PRs #70, #71 and #72 in dependency order. Re-run required checks after base changes and stop if GitHub reports a required check or review gate unsatisfied.
- From `main`, run `publish-runtime.yml` with `publish=true`, `packages=all`, `dist_tag=latest`; then run `publish-cli.yml` with `publish=true`, `documentation_patch=false`. Both workflows must pass release-only security gates. Honor the runtime publishing environment's approval gate.
- Run registry acceptance and record exact package versions, SHA-512 integrity, tags and workflow run URLs in release status. Stop on any mismatch; never overwrite an immutable version.

## ADR: resolve immutable npm archive conflicts

The existing version numbers for five runtime packages and the CLI refer to archives whose integrity differs from the source candidate. Reuse of those version numbers is blocked by npm immutability. Assign new versions only to those six identities; retain the eight runtime archive identities that matched the official CI candidate. The CLI version also changes because its bundled source and runtime inventory change. Release only the exact archives uploaded by successful CI and use the existing trusted-publishing workflows. Do not manually publish or promote tags.

## Evidence and status

- Baseline PR #72 head `38e6654e89baff13418766965f6f2099cd694960`: CI run [50333394427](https://github.com/js-senpai/openadminjs/actions/runs/50333394427) passed the main workspace, CLI Node 22/24, database integration, security, E2E, schema and PostgreSQL/MySQL scaffold checks. SQLite installed-scaffold release preflight found the six archive conflicts listed above.
- Proposed `0.2.2` versions for those five runtime packages and `openadminjs@0.3.2` were absent in read-only npm lookups. No package has been published.
- Candidate commit `0aaa5de6aabe320d85a28f8a239d8303a709741f` runs on PR #72. Local regenerated archive hashes were not equivalent to the uploaded CI artifact and are not release evidence; use the official CI artifact preflight.
- Parent PRs #70 and #71 were drafts with no review submissions at the time this plan was written. Branch protection could not be read by the GitHub integration; GitHub must enforce its merge requirements at execution.
