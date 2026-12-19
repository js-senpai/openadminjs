# CRM Admin

CRM-focused example for contacts, companies, deals and activity logs. Suitable for B2B sales and account management.

**Suggested resources:** `Contact`, `Company`, `Deal`, `Activity`, `Pipeline`, `Owner` (user relation).

## Code in this folder

| Path | Purpose |
|------|---------|
| `prisma/models.fragment.prisma` | `Contact`, `Company`, `Deal`, `Activity` models. |
| `src/resources/*.resource.ts` | Four resource modules. |
| `src/index.ts` | `crmExampleResources` — merge into `registry.ts`. |

### Merge into your app

See [basic-admin](../basic-admin/README.md#merge-into-your-app). Add permissions such as `contacts.read`, `companies.read`, `deals.read`, `activities.read` (and create/update/delete) to your permission seed.

## Run in a generated project

From a **new, disposable** OpenAdminJS project root, with dependencies installed:

```sh
pnpm db:init
node scripts/install-crm.mjs --dry-run
node scripts/install-crm.mjs --apply
pnpm --filter @openadminjs/api db:migrate --name crm_setup --create-only
# Inspect the generated SQL under prisma/migrations before applying it.
pnpm db:init
pnpm db:seed
pnpm dev
```

The installer changes the schema and resource registry, not the database. `pnpm db:init` applies only existing migrations, so generate and review the CRM migration first. Use a disposable development database when creating migrations. For SQLite/MySQL fresh projects follow the provider-specific instructions, rather than copying PostgreSQL migrations. The installer does not connect to the database or overwrite existing resource files. The admin role's wildcard includes the registered CRM permissions; grant explicit permissions to other roles. Open Companies, Contacts, Deals and Activities in the resource navigation.

### Workflow

1. Create a **Company**, then link a **Contact** to it.
2. Create a **Deal** with the company and contact. Move it through Lead, Qualified, Proposal and Won/Lost; use search, filters and sorting to review the list.
3. Record calls, meetings, emails or notes as **Activities**, linked to the deal and/or contact. The records are internal logs; this example does not send mail or place calls.

### Exact money amounts

The CRM uses Prisma `Decimal` for `Deal.amount` in a single project currency.
Enter at most two fractional digits. Clients should send decimal strings, e.g.
`{"amount":"120.50"}`. The REST response serializes the exact decimal as a
string (trailing zeroes may be omitted). The validator also accepts ordinary
finite JSON numbers within this same two-place format for existing clients.
Values with three or more decimal places are rejected; they are not rounded.

**SQLite:** NUMERIC affinity can store fractional amounts as binary floating
point. Large values can lose cents even when passed as strings. The installer
limits new SQLite CRM deal inputs to 15 characters including a minus sign
and decimal point (for example, `999999999999.99`). If you copied the example
manually or already installed the CRM resource on SQLite, review existing
amounts against source records and set `amount.maxLength` to `15` in its
resource config before accepting new writes. Direct Prisma writes and imports
outside the resource API are not covered. For larger exact amounts, use an
exact numeric database such as PostgreSQL. Do not run the installer over an
existing installation to apply this guard.

For an existing install that still has `amount Int @default(0)`, back up the
database, change the field to `Decimal @default(0)` in the CRM Prisma module,
and compose the schema using the project's existing module workflow. Replace
the CRM deal amount's resource configuration with this version (requires the
matching API/admin runtime). In a disposable PostgreSQL copy, generate a
migration with `pnpm db:migrate --name crm_deal_decimal --create-only`. Review
the SQL: it should only widen `Deal.amount` to an exact numeric type; no drops
or data rewrites should be required beyond the type change. Apply under the
normal migration procedure and verify old values and new fractional inputs.
A migration cannot reconstruct fractional digits lost by earlier writes.
Do not re-run the CRM installer over an existing project.
