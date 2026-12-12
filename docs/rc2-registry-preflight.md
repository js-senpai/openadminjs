# RC2 archive and registry preflight

Date: 2026-12-12. Branch: fix/rc2-runtime-inventory. This is a standalone read-only release diagnostic, not a publication workflow or an authorization to publish.

## Acceptance criteria

- Read expected versions from tracked package manifests, without a generated CLI template.
- Require all 13 runtime archives and the CLI archive to pass the existing archive checks before querying the registry. Check the embedded CLI identity against its tracked name and version.
- Compare exact-version public npm metadata using canonical SHA-512. Distinguish match, mismatch, missing (HTTP 404), and unknown. Fail closed for invalid metadata, access errors, oversized responses, and network failures.
- Report all 14 results. Exit nonzero unless all match. A matching registry inventory is not proof of runtime compatibility or permission to release.

## Usage

From the repository root on a network-enabled machine, use Node.js 22 and GNU tar:

```sh
node --test scripts/ai/registry-integrity.test.mjs scripts/ai/candidate-registry.test.mjs
node scripts/ai/candidate-registry.mjs . /path/to/cli-artifacts /path/to/runtime-artifacts
```

Use private, immutable archive directories and artifacts from the exact reviewed candidate. CLI input requires its tarball and SHA256SUMS. Runtime input requires runtime-manifest.json and the exact expected tarball set. The command only reads local files and public registry metadata; it never installs or publishes packages or modifies registry tags. The report contains package names, versions, SHA-256, SHA-512 and status. No raw registry bodies or credentials are emitted.

## Evidence and limitations

Local Node.js 22.16.0: 11/11 tests passed (6 registry-response fixtures and 5 complete local archive-set scenarios). The tests use actual gzip/tar fixtures and the existing archive checks; registry responses are mocked. The four newly committed source/test blobs exactly match the tested files. No actual candidate archive download, public registry query, workspace installation, packaging, PostgreSQL/MySQL acceptance, publication, or workflow integration was executed here. The local checkout remains unavailable due to DNS and pnpm limitations. The earlier workflow edit remains blocked. This standalone tool does not modify or bypass that workflow. Existing checks remain dependent on immutable inputs and do not establish artifact provenance independently of trusted build evidence.

Next: review and authorize the workflow correction, validate actual candidate archives, complete provider acceptance, and record the exact release-gate evidence.
