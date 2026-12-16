# Compatibility and public contracts (candidate)

Support claims must be backed by the installed version and actual CI, not merely a source branch. Historical registry candidate: CLI 0.3.0-rc.1, thirteen runtime packages 0.2.0-rc.1. Current source candidate: CLI 0.3.0-rc.3 and all thirteen runtime packages 0.2.0-rc.3. RC3 was published and passed public registry acceptance on 2026-12-16. Stable versions remain unbuilt and unpublished.

| Dimension | Tested or proposed boundary |
| --- | --- |
| Node | Accepted ADR 0004: `^22.15.0 \|\| ^24.0.0`. Latest patched Node 24 LTS recommended. Node 20 retired; 23/25/26 are not supported in this candidate. CLI CI at 22.15.0, 22 and 24 passed; Linux public registry acceptance passed. Do not extrapolate to other platforms. |
| Package manager | pnpm 9.15.0 reference; RC3 public installation/browser tests passed on all three providers. npm/Yarn public generation passed; full installed public scaffolds remain a stable readiness gate. |
| Database | PostgreSQL 14+ documented, CI PostgreSQL 16; MySQL 8 and SQLite local development tested, provider-specific production migration history requires review. |
| OS | Linux CI reference; Windows agent policy checks are not full CLI/runtime Windows support; macOS full smoke not verified. 32-bit Windows is not claimed: optional Sharp win32/ia32 requires Node 20. |
| Redis | Optional for queue-enabled projects, Redis 7 CI. |
| Package exports | Published runtime root entrypoint (ESM + declarations), CLI root and ./create-project. No deep-import stability promise. Source workspace entrypoints differ. |

Graph: run node scripts/ai/package-graph.mjs; JSON contains workspace entrypoints, internal dependencies and dependency-first order. The release archive builder additionally promotes nodemailer/stripe runtime dependencies and rewrites workspace ranges; the published manifest is authoritative. Public API examples are in scripts/runtime-consumer.mjs; complete symbol inventory and declaration/API diff gating are follow-ups. Apps/API controllers and admin pages are project code, not standalone runtime exports. See ADR 0001.

Proposed deprecation policy: announce deprecated public symbols and replacement in changelog, documentation and types; keep stable compatibility until a documented breaking release with a tested migration. Pre-release APIs may change with explicit notes. No silent breaking changes or claims of support beyond tested environments. Maintainer approval is required for registry promotion and changes to required status checks; release owner/branch settings await operator confirmation.
