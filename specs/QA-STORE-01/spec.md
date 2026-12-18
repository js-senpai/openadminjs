# QA store follow-up

## Problem and scope

The store QA report for PR 71 identified scaffold, access management, plugin generation, origin and upload problems. This follow-up covers these findings and investigation of the unconfirmed MCP connection.

## Behavior and security

- AC-01: API development commands set development mode for the process. Production continues to reject mock payments.
- AC-02: Authorized operators can view and manage admin roles and create admin accounts with selected admin roles. Mutations require explicit permissions, cannot grant permissions the operator lacks, and cannot change the operator's own access. Built-in roles remain protected. Accounts with public roles remain visible and retain those roles when admin access changes. Changes are audited and access changes revoke affected sessions and tokens.
- AC-03: Generated plugins expose the loader's supported export.
- AC-04: A rejected login origin gives actionable guidance while preserving the origin check.
- AC-05: Selecting a file shows its metadata and uploads without requiring manual metadata entry.
- AC-06: Exercise MCP with a matching active admin identity and reject invalid identities and revoked access. Preserve token validation.
- AC-07: Document development setup, refund endpoint and storefront API boundaries.
- AC-08: Exercise OIDC, SMTP and Stripe SDK protocol flows against isolated local fixtures, including invalid responses.
- AC-09: Verify the generated Compose deployment and independently installed runtime packages.
- AC-10: Generic resource create and update translate Prisma foreign-key failures caused by missing related records into a safe HTTP 400 response. Duplicate-key conflicts remain HTTP 409, and raw database details are never returned.

## Constraints

No live payments, production writes, runtime plugin installation or changes to existing migration history. Public account management remains separate. Storefront UI and product variants are outside this fix.
