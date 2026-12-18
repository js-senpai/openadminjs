# Decision on admin access management

## Context

The QA report found that operators could not manage admin accounts or roles through the UI. Existing built in roles are refreshed by seed, and public account management has a separate realm.

## Decision

Keep built in roles read only and use the existing role and permission tables for custom admin roles. Add separate permissions for managing roles and admin accounts. Check the operator's current grants in a serializable transaction, restrict grants to permissions the operator holds, and prevent changes to the operator's own access. Revoke sessions and tokens when access changes and audit the change.

## Consequences

Existing schemas and public account contracts remain compatible. Built in role changes still require editing the blueprint and running seed. New permission rows require the normal seed process. Operators cannot edit a role assigned to themselves or manage an account with greater privileges.
