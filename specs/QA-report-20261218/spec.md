# QA report regressions, December 2026

Base is 9acda3e on codex/report-bugfix. The report tested the published 0.3.1 scaffold. Recheck against current source and preserve already corrected behavior.

- AC-01: Development API uses the Nest compiler with decorator metadata so DTO validation and implicit constructor injection agree with production.
- AC-02: Authorized administrators can create public accounts and change the name, password or status of public-only accounts. Blocking or resetting a password revokes sessions and tokens atomically. A separate permission allows deletion of blocked public-only accounts without linked history. Changes are audited. Administrative identities cannot be changed through this operation.
- AC-03: Order details show bounded item and transaction data only to readers with the respective permissions. Authorized refunds use the existing guarded refund endpoint.
- AC-04: Explicitly enabled development mock checkout uses the payment provider, records one paid order and transaction on retry, and accepts loopback HTTP redirects only outside production. Production mock payments remain forbidden.
- AC-05: Navigation opens the plugins page, validation messages are visible and invalid controls have a red border, and JSON fields explain their format.
- AC-06: Overview shows permission-filtered commerce metrics for the selected period, with revenue separated by currency.
- AC-07: Russian resource navigation, list and form controls use localized labels and complete sentences.

Non-goals include deletion of accounts with linked history, privilege assignment, production mock payments and live Stripe verification. Blocking preserves order and audit history.
