# OA-076 — Complete plugin execution and delivery

## Scope
Complete the missing extension dispatch paths and documented operational integrations identified in the audit. Keep trusted plugins in process and preserve existing resource authorization.

## Acceptance criteria
- AC-01: Registered API routes dispatch through an authenticated, permission-checked namespace. Asynchronous request hooks are awaited with documented failure behavior.
- AC-02: Registered jobs execute through the configured queue with explicit dispatch authorization and bounded, durable retry handling.
- AC-03: SEO hooks contribute to public metadata and sitemap through published records only. Admin menu, page and action declarations have supported, permission-checked UI behavior.
- AC-04: The image optimizer actually encodes supported images with bounded processing. SMTP configuration fails closed for production delivery and mail events are connected to supported account and order flows.
- AC-05: Stripe live use requires explicit configuration and validates mode and signed events. Existing test and custom provider flows remain compatible.
- AC-06: Document configuration, trust boundaries, supported contracts and operational limits. Verify execution with isolated tests and report live integrations separately.
- AC-07: CLI tests use a temporary generated template so pre-push checks leave the working tree unchanged.

## Non-goals
No runtime package installation, untrusted plugin sandbox, live transactions, deployment or new public account registration.
