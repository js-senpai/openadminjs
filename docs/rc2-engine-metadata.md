# RC2 engine metadata synchronization — M1-02 AC-09

Date: 2026-12-13. Implementation head 1917e576f1423ff707f38104405405d82c560d6e, PR #54.

## Scope
The runtime packer now derives its advertised Node engine string from the tracked CLI manifest. Candidate preflight requires identical metadata in the embedded CLI and all thirteen runtime manifests before any registry lookup. Historical artifact-only verification still supports checking archives without an expected engine. The current advertised range remains >=20. Exact-string metadata agreement is not a semver parser, dependency engine inventory or evidence that Node 20 works with the patched graph. ADR 0004 remains proposed; no new Node support contract approved.

## Evidence
- Initial local RED: 16/20 passed, four failed. GREEN: 42/42 release tests. Repeated Linux workspace-mode run on Node 22.16.0 passed 42/42 on 2026-12-13. All six changed helper/test files matched their Git blobs: 2e274dd8f3e10afc1645319f64b38edd8cd94d7b, 446d0e3c5c6524043a2e34f8c9e4d7119f98c051, 994065fd4cdf131feccfb00d082a47dcb978c9c2, f82e366668bbbe33cb3ce0bd6eaf8393688f2f95, f7be3842bae4ee4f22ed806823bfc137ebef0b18, 121aea41c53f26cfe4215ced2a59898b592ebfd2.
- Original historical candidate ZIP SHA-256 verified again: 7b29a70666d9f1848a88f627e92451e581f5a6ee68368ac5ffddc8a9620df334. Actual historical artifacts verified 14/14 against a disposable copy of historical identity manifests, including >=20. Changing only the copied CLI engine to the hypothetical range ^22.15.0 || ^24.0.0 rejected that historical artifact set with Runtime engine mismatch. Original archives and manifests unchanged. No network lookup needed.
- Agent run 49083194351/job 150982622879 failed specifically with unmapped AC-09. Policy tests, workflow pin and container checks, and credential history scan passed. Complete acceptance mapping in this documentation slice; no policy change or exemption. Main CI run 49083194376/job 150982624636 had passed frozen install/lint/typecheck and was running tests at inspection. Final exact-head CI remains pending.

## Remaining gates
Fresh packing with the modified packer, complete workspace build on the final head, real installed consumers, strict dependency engine and security audits and full release acceptance are NOT RUN locally. No new package versions, Node contract change, workflow change, merge, publication or deployment. Proposed RC3 is subject to ADR approval; see PR #54 comment 7668328329. No manual CI rerun.
