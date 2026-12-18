# OA-075 — Payment extensions and role-scoped MCP

## Problem and scope
The store hardcodes Stripe and development mock payments. No MCP endpoint exists. Add trusted payment adapters and an opt-in remote MCP resource server for explicitly selected admin resources.

## Acceptance criteria
- AC-01: Trusted manifest plugins can register named payment adapters. Checkout, signed webhooks and refunds use the persisted provider identity and validate order, amount and currency. Duplicate or unsupported providers fail closed.
- AC-02: Existing Stripe and mock flows remain compatible. Custom checkout and refund retries use stable idempotency keys and ambiguous outcomes require reconciliation.
- AC-03: `/mcp` supports Streamable HTTP and OAuth protected-resource discovery when configured. Verify issuer, audience, signature, expiry and map the subject to an active admin identity.
- AC-04: MCP resource tools use the existing resource service and current role, field and owner restrictions. Only explicitly configured resources are exposed. Writes require explicit enablement and OAuth scope. Sensitive resources are excluded.
- AC-05: Document provider registration, OAuth setup, permissions, deployment and limitations. Exercise protocol, authorization and negative payment cases in tests.

## Constraints
Plugins are trusted in-process code. No runtime installation. The existing AI assistant remains read-only. MCP is a separate opt-in integration. External OAuth authorization server handles login, consent and client registration. No live payments or deployment are authorized.
