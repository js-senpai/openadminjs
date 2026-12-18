# Trusted adapters and external OAuth

Register payment adapters at startup through the existing trusted plugin manifest. Persist provider identity so changing configuration cannot redirect an existing order to another provider. Require adapters to authenticate webhooks and supply normalized identifiers. Preserve the existing Stripe test-only flow and development mock restrictions.

Host MCP as an OAuth resource server using an operator-configured issuer and JWKS. The authorization server must issue audience-bound access tokens with `mcp.read` or `mcp.write` and a subject matching an existing admin OIDC identity. Resolve role permissions from the database on every request. Expose an explicit resource allowlist and disable writes by default. This avoids introducing a second credential issuer or changing the read-only built-in assistant.
