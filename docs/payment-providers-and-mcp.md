# Payment providers and MCP

## Payment adapters

The store supports built-in Stripe and the development-only mock. Other gateways can be added through trusted startup plugins. Plugins execute in the API process with the application's privileges. Install and review their code during deployment. The admin UI cannot install packages.

Implement `RegisteredPaymentProvider` from `@openadminjs/plugin-sdk` and register it in a plugin. The adapter is responsible for the gateway's SDK, credentials, signature verification and idempotency guarantees. The following example assumes `createGatewayAdapter` is your gateway-specific implementation.

```ts
import type { OpenAdminPlugin } from "@openadminjs/plugin-sdk";
import { createGatewayAdapter } from "./gateway-adapter";

export const openAdminPlugin: OpenAdminPlugin = {
  id: "com.vendor.gateway",
  version: "1.0.0",
  register({ registerSurface }) {
    registerSurface({ paymentProviders: [createGatewayAdapter()] });
  }
};
```

Declare the package in `apps/api/plugins.manifest.json` and install it as an API dependency through your normal deployment process.

```json
{
  "version": 1,
  "plugins": [{
    "id": "com.vendor.gateway",
    "package": "@vendor/openadmin-gateway",
    "enabled": true,
    "trustMode": "trusted",
    "capabilities": ["payments.register"]
  }]
}
```

Set `OPENADMIN_COMMERCE_ENABLED=1`, `PAYMENT_PROVIDER` to the adapter's unique name, and configure `CHECKOUT_SUCCESS_URL` and `CHECKOUT_CANCEL_URL`. Use HTTPS in production. Set gateway credentials in the deployment secret store. Configure the gateway to POST its raw signed events to `/store/webhook/<provider-name>`.

An authorized administrator requests a refund with
`POST /admin/resources/orders/:id/refund`. The response can remain pending
until the provider confirms the refund.

The adapter implements `createCheckout`, `verifyWebhook` and `refund`, plus a lower-case `signatureHeader` such as `x-gateway-signature`. Checkout and refund receive stable `idempotencyKey` values. Verify webhook signatures over the original bytes and enforce the gateway's replay protections before returning an event. For recognized events return `orderId`, `providerEventId`, `providerSessionId`, amount in minor units and uppercase currency. Successful payment and full-refund events also require `providerTransactionId`. Return `unknown` for unrelated events. Send a signed full-refund event to complete `refund_pending` orders. Partial refunds are unsupported.

Provider identity is stored with each new order. Keep the adapter available until its outstanding orders and refunds are reconciled. The application retries checkout with the same key for at most one hour. Ambiguous refunds remain pending for operator reconciliation. The adapter must honor the gateway's idempotency retention and must never treat browser redirects as payment confirmation. Review gateway-specific reconciliation and test with its sandbox before enabling live payments. Mock remains restricted to development and tests.

## Stripe configuration

Enable commerce with `OPENADMIN_COMMERCE_ENABLED=1`, set `PAYMENT_PROVIDER=stripe`, and configure `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` and HTTPS checkout redirect URLs. Test keys use the test profile. Live keys additionally require `NODE_ENV=production` and `OPENADMIN_STRIPE_LIVE=1`. Keep secrets in the deployment secret store. Signed webhook events must match the stored order mode. Legacy orders with no mode are treated as test orders.

Validate the full checkout, signed webhook and refund flow in the gateway sandbox. Live activation requires separate operator approval and verification of the real gateway configuration. Changing modes can prevent reconciliation of outstanding orders, so retain access to the original mode until those orders are resolved.

Apply the additive `order_payment_provider` and `order_payment_mode` migrations before deploying this version. Back up and review migrations using your deployment process. Do not roll back the column while custom-provider orders exist.

## MCP server

MCP is disabled by default. Enable it on the API with an external OAuth authorization server that issues JWT access tokens for the MCP resource. The server must support the client's OAuth registration method, such as DCR or CIMD, and issue RFC 9068-style tokens with `typ` set to `at+jwt`, `iss`, `aud`, `sub`, `exp` and a space-separated `scope` claim. Configure authorization, consent and PKCE at the identity provider.

```dotenv
OPENADMIN_MCP_ENABLED=1
OPENADMIN_MCP_URL=https://api.example.com/mcp
OPENADMIN_MCP_ISSUER=https://identity.example.com
OPENADMIN_MCP_JWKS_URL=https://identity.example.com/keys
OPENADMIN_MCP_RESOURCES=products,orders,posts,categories
OPENADMIN_MCP_WRITE=0
```

The token audience must equal the full MCP URL. Pre-link each operator's existing `User.oidcKey` to `issuer-without-trailing-slash::subject` using the same issuer and subject as the access token. Assign the user an active admin-realm role. Email matching does not link accounts. Pairwise subjects can differ between OAuth clients, so verify the subject issued for the MCP client. Role and account status are checked on every HTTP request.

Expose the API over HTTPS and preserve the public `Host` header through the reverse proxy. The endpoint publishes `/.well-known/oauth-protected-resource/mcp` and accepts Streamable HTTP at `/mcp`. Browser origins must match the configured API origin. Local HTTP is accepted only in development and tests.

Connect the URL as a custom MCP server in ChatGPT and select OAuth. Configure the identity provider to support the ChatGPT client registration method and grant `mcp.read`. Other MCP clients can use the same discovery metadata and OAuth flow. ChatGPT workspace policies may restrict custom connections.

For writes, set `OPENADMIN_MCP_WRITE=1` and grant the OAuth client `mcp.write` as well. Each operation still requires the corresponding current resource permission, field permissions and owner scope. Only resources explicitly listed in `OPENADMIN_MCP_RESOURCES` are available. Users, API tokens, settings, audit logs, job logs, webhook logs, notifications and files are excluded. Writes use the normal resource service and audit trail. Review the allowlist and role grants before enabling writes. The built-in AI assistant remains read-only.

Tools include `list_resources`, `list_records`, `get_record` and, when enabled, `create_record`, `update_record`, `delete_record`. Tool responses and request sizes are bounded. OAuth tokens, gateway keys and webhook secrets must never be placed in prompts or plugin manifests.
