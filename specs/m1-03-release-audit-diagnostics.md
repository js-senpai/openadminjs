# M1-03 / AC-07: actionable release audit diagnostics

## Incident (2026-12-16)
CLI release run [49793578793](https://github.com/js-senpai/openadminjs/actions/runs/49793578793) stopped before publication. Workspace prod/dev audit reported two moderate advisories each; generated scaffold prod audit reported one. Three database and three installed-scaffold jobs failed at the audit gate. CLI tests, archive build and runtime archive build succeeded. The saved preflight shows the runtime versions match; CLI publication remains pending. Advisory identities are not present in the inspected release logs or saved preflight. Do not infer affected packages from counts.

## Acceptance
- AC-07a: expose only the already sanitized, sorted and deduplicated package names from summarizeAudit in workspace and scaffold release audit output.
- AC-07b: both scopes still execute; any non-clean or unavailable result blocks publication. Raw advisory titles, URLs, paths, stderr, and unsafe names remain excluded.
- AC-07c: regression test covers findings, a clean scope, duplicated names and malicious names. No dependency, lockfile, runtime package, template, release version, trust binding or dist-tag changes in this patch.

## Recovery
Obtain fresh diagnostic audit evidence; identify exact affected versions and patched versions before updating dependency policy and lockfile. If candidate archive bytes change, revalidate immutable runtime package integrity; never overwrite published versions. Publish only after exact-head required gates pass and owner approval. Public registry acceptance remains pending.

## Verification
PR CI and fresh real registry audits pending; no release authorized by this spec.
