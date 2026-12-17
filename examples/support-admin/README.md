# Support / Helpdesk Admin

This example supports tickets with priority, status, agent assignment and internal or public message records. SLA timers and canned responses are possible extensions, not implemented here.

**Suggested resources:** `Ticket`, `TicketMessage`, `Agent`, `Team`, `Macro`, `SlaPolicy`, `Customer` (link to CRM or reuse contact model).

## Code in this folder

| Path | Purpose |
|------|---------|
| `prisma/models.fragment.prisma` | `Ticket`, `TicketMessage`, `SupportAgent`. |
| `src/resources/tickets.resource.ts` | Ticket resource. |
| `src/resources/ticket-messages.resource.ts` | Message rows linked to tickets. |
| `src/resources/support-agents.resource.ts` | Read-only assignment roster. |
| `src/index.ts` | `supportExampleResources`. |

### Merge into your app

See [basic-admin](../basic-admin/README.md#merge-into-your-app). Prisma client exposes `ticketMessage` for model `TicketMessage`; the resource name is `ticket-messages` (kebab-case).


### Assign a ticket

Seed at least one `SupportAgent` with a display name. Give helpdesk operators
`support-agents.read` alongside their ticket permissions (including
`tickets.update` to reassign or close a ticket). The roster is separate from
login accounts and is populated by the operator's seed, not by this admin
resource. Open or edit a ticket, select an **Assignee**, and save. Set the
status to **Closed** when the work is done.

If the example is already installed, add the optional `Ticket.assigneeId`
column, relation and index plus the `SupportAgent` model to the existing
schema. Generate and review a migration on a disposable copy first, and
check that existing tickets and messages are preserved. Do not append
duplicate models or use a database reset.
