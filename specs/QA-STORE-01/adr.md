# Decision on admin access management

## Context

The QA report found that operators could not manage admin accounts or roles through the UI. Existing built in roles are refreshed by seed, and public account management has a separate realm.

## Decision

Keep built in roles read only and use the existing role and permission tables for custom admin roles. Add separate permissions for managing roles and admin accounts. Check the operator's current grants in a serializable transaction, restrict grants to permissions the operator holds, and prevent changes to the operator's own access. Revoke sessions and tokens when access changes and audit the change.

## Consequences

Existing schemas and public account contracts remain compatible. Built in role changes still require editing the blueprint and running seed. New permission rows require the normal seed process. Operators cannot edit a role assigned to themselves or manage an account with greater privileges.

## Decision on invalid resource relations

Generic resource writes can fail with Prisma `P2003` when a relation points to a missing or concurrently removed row. For create and update, return HTTP 400 with a generic actionable message, because the submitted relation value is invalid for that write. Keep unique-key conflicts mapped to HTTP 409. Do not include Prisma metadata or database details in the response. Delete constraint failures retain the existing conflict behavior because they indicate that the record is still referenced.
