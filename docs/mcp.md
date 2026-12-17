# Remote MCP (preview)

OpenAdminJS can expose registered admin resources to OAuth-enabled MCP clients
through HTTPS `/mcp`. Disabled by default; the built-in read-only assistant and
personal API keys are unchanged. This is a preview until CI, installed scaffolds
and real authorization-server/client interoperability have been verified.

## Configure an authorization server

Use a trusted OAuth authorization server that supports authorization code + PKCE
(S256), resource indicators, authorization-server discovery, client registration
compatible with the chosen MCP client, and RFC 7662 authenticated introspection.
Register the exact public MCP URL as the resource/audience. Consent must be
shown by the provider. Grant only user-delegated access tokens, not client
credentials, refresh tokens or ID tokens. The provider must distinguish token
classes at introspection and return `active`, `iss`, `aud` (the exact MCP resource
alone), `sub`, `token_type: Bearer`, numeric `exp` and `scope` for valid user access
tokens. Providers that omit these fields or cannot enforce this contract are
unsupported. Do not disable checks to make such a provider work.

The OAuth subject must already be linked to an active OpenAdminJS account using
the existing `oidcKey` convention: issuer without a final slash + `::` + subject.
No email auto-linking or automatic provisioning. Only the account's current
admin-realm roles apply. Browser logout/password reset is not an external IdP
token revocation: revoke external access at the authorization server. Account
disablement and removal of admin roles or permissions apply on the next request.

## API environment

Set these on the API server, not the admin frontend. Keep secrets in ignored
environment files or deployment secret storage.

```dotenv
OPENADMIN_MCP_ENABLED=1
OPENADMIN_MCP_RESOURCE_URL=https://api.example.com/mcp
OPENADMIN_MCP_ISSUER=https://identity.example.com
OPENADMIN_MCP_INTROSPECTION_URL=https://identity.example.com/oauth/introspect
OPENADMIN_MCP_INTROSPECTION_CLIENT_ID=your-confidential-resource-client
OPENADMIN_MCP_INTROSPECTION_CLIENT_SECRET=replace-at-deploy-time
OPENADMIN_MCP_RESOURCES=posts,categories
OPENADMIN_MCP_WRITE_ENABLED=0
# Optional: exact HTTPS browser origins, comma-separated (no wildcards).
OPENADMIN_MCP_ALLOWED_ORIGINS=
```

Use the same resource URL for OAuth registration and client setup. Configure
your reverse proxy to forward `/mcp` and
`/.well-known/oauth-protected-resource/mcp` to the API, preserve authorization
headers, enforce HTTPS, and apply an MCP request body limit (64 KiB recommended).
Browser clients need the existing API CORS configuration to allow their origin.
Server-to-server clients generally do not send Origin. Keep provider
introspection credentials separate from public MCP client credentials.

## Connect a client

1. Add a remote MCP connector using `https://api.example.com/mcp`.
2. Follow the provider OAuth login and consent flow. The provider must support the
   client's registration and redirect URI mechanism.
3. Grant `openadmin:mcp` for read operations.
4. For writes, explicitly set `OPENADMIN_MCP_WRITE_ENABLED=1` and grant both
   `openadmin:mcp` and `openadmin:mcp:write`. Ask for only the scopes needed.

Tools are listed per principal; direct invocations also re-check permissions.
The service reuses existing field, ownership, validation, hooks and resource
audit rules. Tool annotations are client hints, not server-side human approval.
Only resources in `OPENADMIN_MCP_RESOURCES` are exposed, and credential,
role/permission and settings models are excluded even for wildcard admins.
Review custom resource actions before exposure. No raw SQL, shell, arbitrary HTTP,
bulk changes, upload, payment/refund endpoint or system administration tools.

| Tool | Capability |
| --- | --- |
| list_resources | Discover exposed resources and permitted operations |
| list_records | List records with search, sort and pagination (max 20) |
| get_record | Read a single record |
| create_record | Create using existing resource validation |
| update_record | Edit a single record |
| delete_record | Delete a single record |
| run_action | Run an authorized registered record action |

## Protocol and operational limits

Stateless Streamable HTTP JSON response mode, initial versions 2025-11-25,
2025-06-18 and 2025-03-26; GET/DELETE return 405, no SSE or session resumption,
no batches. The 2026 protocol revision is not implemented in this preview.
OAuth discovery, actual Claude/other client compatibility and provider behavior
must be tested before enabling in production. No new database migrations.
Disable `OPENADMIN_MCP_ENABLED` to remove access immediately on restart;
disable writes independently and revoke provider tokens when needed.

MCP is an external data sharing channel: expose only reviewed resources and
fields, including custom metadata and nested JSON; clients may retain returned
data. Do not enable against unreviewed production resources. Existing API rate
limits apply by IP for external tokens. Do not retry ambiguous writes blindly.

References: [MCP authorization](https://modelcontextprotocol.io/specification/2025-11-25/basic/authorization),
[RFC 9728](https://www.rfc-editor.org/rfc/rfc9728), [RFC 7662](https://www.rfc-editor.org/rfc/rfc7662).
