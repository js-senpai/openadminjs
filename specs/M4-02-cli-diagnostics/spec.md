# M4-02 — CLI diagnostics and resource model resolution

## Evidence and scope
2026-12-17 UI/CLI addendum S-8 and S-9 confirmed by source: Redis is required by doctor despite create allowing it; Prisma validate uses root CWD instead of apps/api. S-10 partially confirmed: missing models are checked and drafts intentionally unregistered, but plural inputs are interpreted as new models. S-11 is expected UI rate-limit behavior.

## Acceptance criteria
- AC-01: Blank/missing Redis passes as disabled; missing required credentials still fail.
- AC-02: Doctor resolves installed project Prisma CLI and runs from apps/api with an absolute schema path; real failures remain failures without raw diagnostics or secret values.
- AC-03: Resolve exact model names and unambiguous aliases; Book/books map to the same model and route. Reject ambiguous aliases and comments pretending to declare models.
- AC-04: In an existing schema project, missing model errors before writes including dry run and force. Explicit --allow-missing-model preserves resource-first workflow; standalone generation unchanged. Existing overwrite protection and schema preservation remain.

## Non-goals
No dependency or schema changes, no UI changes, no rate-limit changes. Compatibility adjustment for previously implicit drafts in existing projects requires owner review before merge.
