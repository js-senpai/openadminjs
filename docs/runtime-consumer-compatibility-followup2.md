# Consumer compatibility remediation — follow-up 2

Evidence: run 48981156623, job 150654093544, head 7176668. Both workspace scopes clean; exact Node 22.15 and Node 24 engine-strict installs and CLI/GraphQL checks passed. Nested npm override red regression reproduced the expected AssertionError and corrected CLI passed. All thirteen runtime tarballs packed, actual isolated npm consumer installed and smoke passed, clean npm production audit, CycloneDX inventory generated. Do not rerun the unchanged runtime archive and Node 24 steps in this diagnostic-only iteration; full release acceptance still requires all existing gates.

Fresh scaffolds exposed three independent issues:
- pnpm strict peers: browserslist 4.28.7 expected, 4.29.6 resolved. Candidate pins audited 4.28.7 globally in the generated template only (not the workspace lock) to avoid intersecting peer range rewrite. Confirm strict resolution and audits.
- Yarn Classic tried registry lookups for local prerelease packages because wildcard does not match prerelease semver. Candidate pins actual local workspace version for every workspace-protocol reference, for both npm and Yarn. Reject missing/duplicate local links before writing manifests. New tests cover exact prerelease and missing links, existing scaffold tests updated. npm edgesOut failure may share this cause, but is not diagnosed yet; if it persists capture restricted stack lines.
- CLI preflight requires SHA256SUMS; the probe omitted it. Generate the checksum before invoking unchanged archive scanner, install real archive and audit. This is a workflow fixture issue, not evidence of a leaked credential.

The candidate remains in isolated branch pending acceptance and ADR approval. No public Node runtime contract change or release. Fresh lock-only resolution is not full install/build acceptance. Full database/browser and registry-mode matrices remain open. One bounded runner, no changes to release gate or production data.
