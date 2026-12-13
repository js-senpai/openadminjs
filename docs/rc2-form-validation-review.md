# RC2 historical browser review and field correction — M3-01 AC-14

Date: 2026-12-13. Base 8ae6f09c38b3e38bcb0c474c4521817adcd23d3d. PR #54.

## Exact-head CI checkpoint
CI 49081180749 / job 150976345197 and agent engineering checks 49081180748 passed at the base. The logs confirm 37/37 offline release regressions, CLI 122/122 (including all seven runtime deletion-conflict cases), admin 156/156 and workspace lint/typecheck/build, PostgreSQL/Redis integration and E2E. Release dependency audits and the full installed/pack/provider matrices were skipped under draft policy. This evidence predates the form correction.

## Historical browser screenshots
Downloaded installed-external-runtime-smoke artifact 16622462323 from successful run 48987832896 (historical candidate 997cd77). Actual ZIP SHA-256 055ea10b1ef1b5e9579f2a00541db4b2e231193d02709d618d296c38e6f07984 matches GitHub metadata. Safely read 14 regular ZIP entries; verified and visually reviewed montages of all 13 PNGs (8 desktop at 1440px width, 5 mobile at 390px). Login, populated resource table, create/detail and mobile navigation, filter and command dialog render in the intended Open Core style. Some overview/empty-resource screenshots capture loading or animation states; these do not establish fully settled visual acceptance. Full-page screenshots do not prove all offscreen modal behavior, accessibility or contrast compliance.

Both create-form captures show Required and the summary despite a nonempty title. This confirms the previously recorded visual finding on a successful installed journey. Source blobs 08bc768a88a3e1157139b74cb06ac5ac6ec38b17 (component) and 5a4ff48d73bbc68d77ebbdc21f900c077649d752 (payload helper) extracted from the original candidate ZIP match the base branch blobs. Inspection confirmed validation state is only reset by initial-data effect or next submit, never on field change. No claim that the previous browser journey failed; its save succeeded.

## Scoped fix and validation
Revalidate only previously errored fields when a value actually changes, using existing buildFormPayload rules. Replace or clear that field error, keep other errors and the summary until all visible errors are gone. Unmapped/generic errors remain, and submit-time validation and server authority are unchanged. No request during correction, no dependency or styling change.

- Four new pure regression cases: Node 22.16.0 --experimental-strip-types --test, adapting only Vitest import to node:test, RED 0/4 (missing helper), GREEN 4/4. Strict standalone tsc --noUncheckedIndexedAccess passed. Helper blob f3344bdd46e424aa1a73baa52376d2887e1d61a2 and component blob 11599ed48a50cb1121aaa2aaca8acb931e820a3c match local tested/parsed files. TSX transpile syntax diagnostics 0 (not complete component typecheck).
- Three new Testing Library cases for required/JSON correction, independent server field errors and generic submit failure retention. Authored, NOT RUN locally: pnpm/installed React workspace unavailable.
- Existing installed browser smoke now checks Required and summary disappear and aria-invalid becomes false after title fill. New browser assertion NOT RUN. Historical screenshots do not establish the corrected visual result.

No manual CI dispatch, no workflow modification, no change to Node support, no main merge, deployment or publication. New exact-head CI, fresh candidate and full release acceptance remain necessary. The original candidate and historical screenshots remain unchanged.
