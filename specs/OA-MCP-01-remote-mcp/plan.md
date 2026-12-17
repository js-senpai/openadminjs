# Implementation plan and ADR

Use the existing Nest application as a resource server, with a separately configured OAuth authorization server supporting MCP discovery, PKCE, resource indicators and client registration. Require authenticated RFC 7662 introspection rather than treating an OIDC ID token or admin JWT as a delegated access token. This keeps token lifecycle and consent with the provider and avoids implementing an authorization server in the framework.

Use explicit resource allowlists and a separate write switch/scope; reuse AdminResourceService for authorization and mutations. Keep transport stateless and avoid adding dependencies until SDK/lockfile compatibility can be tested. Roles: architect, security reviewer, implementer, tester. Existing CI is the release gate. No schema migration.

Runtime checks must include real IdP + Claude/Inspector, installed CLI scaffold, PostgreSQL/MySQL/SQLite parity, revocation, denied operations and audit review. Do not merge on static review alone.
