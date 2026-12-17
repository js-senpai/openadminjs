# Acceptance evidence

Fresh source-mode CLI scaffold with pnpm 9.15.0, Node 24, PostgreSQL 17.12 and Redis 8.0.2; no reused databases. Installed the CRM example, generated and reviewed the four-table migration, applied it, seeded a synthetic administrator, and ran a production build. Exercised the install in Chromium at 1440px and at 390px for the mobile journey.

- AC-01: System Logs level, search and both date controls have explicit visible labels. Verified filter behavior and each control's accessible name.
- AC-02: Create, reveal and revoke an API token in the admin. The obsolete one-time value disappears; the focused test also checks that revoking another token leaves the current one-time prompt alone.
- AC-03: Uploaded a synthetic file from Files, downloaded and byte-compared the original from its detail page, then deleted it. The implementation reuses the existing authenticated download route.
- AC-04: Route sweep covered the configured workspace, all 17 registered resource lists, file/audit redirects, administrative pages, and generic create/detail/edit routes. Checked search/publish, product edits, related CRM records, notifications, Redis jobs, language, theme, mobile navigation and logout.
- AC-05: Category and post creation succeeds with a generated slug; explicit slugs remain supported. A value with no ASCII slug representation returns a field-level validation error before Prisma. The installed smoke also verifies title edits do not rewrite a URL slug.

Workspace unit tests and lint ran locally; the post-fix production app was rebuilt. Email/OIDC, enabled external AI, real payment processing, and the wider provider/package-manager installation matrix were not part of this walkthrough. No deployment, external calls for these integrations, or production database writes.
