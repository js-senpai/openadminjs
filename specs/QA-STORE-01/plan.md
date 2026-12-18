# Implementation plan

1. Characterize the reported failures with scoped tests.
2. Add guarded admin access endpoints and the admin screen using existing RBAC tables.
3. Fix development mode, plugin export, origin guidance and upload metadata display.
4. Exercise MCP over HTTP with identity mapping, update setup docs and review the diff.
5. Run scoped checks and applicable repository gates, recording any blockers.
6. Reproduce invalid relation input through the admin form, map create/update foreign-key errors to a client response, and recheck valid relation saves and duplicate handling.

## Decision on access management

Built-in roles are owned by seed and remain read-only. Custom role and account changes require separate permissions, cannot grant permissions beyond the operator's current rights, and cannot alter the operator's own access. This keeps existing seed behavior and avoids schema changes. Mutations use serializable transactions and audit records.
