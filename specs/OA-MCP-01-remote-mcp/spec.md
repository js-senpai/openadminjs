# OA-MCP-01 — Remote MCP resource management

## Goal
Expose an opt-in /mcp HTTP endpoint for external MCP clients using delegated OAuth and the existing admin realm, current resource permissions, ownership, field projection, validation, hooks and audit records.

## Acceptance
- AC-01: disabled by default; fixed HTTPS resource and issuer; protected resource metadata and OAuth Bearer challenge.
- AC-02: introspection checks active access token, issuer, exact resource audience, expiry, subject and scope; only existing pre-linked active admin users; live roles on each request.
- AC-03: list and invoke only explicitly exposed resources; service enforces existing record and field policies. No direct database query tool, arbitrary endpoints, API token issuance or credential resources.
- AC-04: writes separately enabled and require write scope plus current permission; destructive tool annotations; rejected calls never invoke resource mutations.
- AC-05: bounded JSON-RPC input, stateless Streamable HTTP JSON responses, no raw internal errors; protocol negotiation and notification handling.

## Non-goals
No change to the built-in read-only assistant, no token minting, no implicit email linking, no role creation, no shell access. Initial protocol target 2025-11-25 and 2025-06-18; newer protocol and client/provider interoperability require separate verification. No production deployment before review.
