# Plan

Extend the plugin capability registry with payment adapters and bind new orders to the selected provider using a nullable column. Preserve legacy Stripe and mock orders. Reuse the existing resource service for MCP tools and validate OAuth access tokens against a configured issuer and audience. Verify role permissions on every request. Test with synthetic providers, signed tokens and MCP protocol requests, then run workspace checks. Roll back code independently of the additive nullable database column after reviewing outstanding orders.
