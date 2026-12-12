# M1-02 — Consumer build compatibility

AC-01: API webpack externals discover both app-local and root-hoisted installed dependencies, without changing the internal runtime or ESM allowlist. Reproduce root-only externalization failure on the original configuration and pass after correction.
AC-02: Fresh pnpm and Yarn source projects resolve, audit both dependency scopes, install with scripts enabled, validate SQLite schema, build resource and API packages. No peer suppression or advisory exclusions. npm 11.6.2 optional Apollo peer fixture is diagnostic only; a clean result must precede any supported template policy change.
AC-03: Preserve existing release gates and document exact candidate evidence and residual risks. No publication, federation feature, Node support change or full HTTP/browser acceptance implied.

AC-04: Generated npm projects apply the reviewed exact peer compatibility policy during scaffold creation without post-generation manifest edits. Preserve all unrelated overrides; exact direct Nest pins replace redundant overrides, GraphQL utils and Sharp use verified flat pins, Next and next-intl are exact. Validate template drift before writing manifests and verify all resolved pin instances, both audits, strict install and API build. pnpm and Yarn policies are unchanged. No peer bypass.
