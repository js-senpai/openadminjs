# OA-074: Scaffold the matching Docker reference profile

## Problem
A new project received the root Docker Compose files even when its database,
package manager or runtime mode did not match that reference stack. Also,
`--no-install` creates no lockfile, whereas the reference build requires one.

## Acceptance
- AC-01: The built-in pnpm/PostgreSQL source scaffold keeps the reference stack,
  documents generating a reviewed project lockfile separately, and reports an
  actionable diagnostic if Docker is built before that step. The image build
  continues to use a frozen lockfile.
- AC-02: Other built-in profiles do not receive the mismatched Docker/Compose
  files and explain the need for a deployment for their selected profile.
- AC-03: Custom templates keep their own deployment files. The generated
  container context retains environment-file exclusions, and the canonical
  repository Dockerfile and Compose are unchanged.

## Non-goals
No installation during `--no-install`, no alternate stack implementation,
no changes to existing project deployment files, and no production rollout.

- AC-04: Start a clean PostgreSQL/pnpm source scaffold on a disposable CI runner
  with its own lockfile and Compose migration. Verify API readiness and the
  protected dashboard redirect to a login URL on the public HTTPS origin rather
  than the internal app port. No deployment or external credentials.
