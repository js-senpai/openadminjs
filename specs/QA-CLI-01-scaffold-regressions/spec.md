# QA-CLI-01: generated project command regressions

Base: OpenAdminJS candidate cde12147 (QA INST-07, INST-10 and CLI-GEN-01).

- AC-01: The root generate script for npm, pnpm and Yarn Classic calls the shipped API workspace Prisma generator; no shell evaluation or added dependencies.
- AC-02: Doctor validates the schema with the same DATABASE_URL precedence as the application (process environment over apps/api/.env) without printing connection secrets. Redis is optional and no connection is attempted when unset.
- AC-03: A conservative upgrade with a manual change exits nonzero for --apply, marks proposed updates as not applied in JSON, and does not change any file. A preview remains non-mutating; local-edit/rollback protections are not changed.

Non-goals: changing a project database automatically, auto-applying manual changes, changing authorization behavior, or publishing a package as part of the regression tests.

- AC-04: Auth challenge redirects remain same-origin on a browser-facing HTTPS reverse proxy, even if middleware sees the internal HTTP listener address.
