# QA-SW-01 — Support assignment and registered plugin widgets

- AC-01: Register a minimal Support Agent roster (ID and display name) and an optional ticket relation so authorized agents can assign a ticket from a normal admin form and proceed to close it. Existing tickets and messages survive the reviewed migration. Creating or editing roster entries is not part of this example's admin surface.
- AC-02: Display registered widget titles from the existing authenticated admin endpoint in a separate dashboard section. Treat everything as text; do not execute plugin content, infer health status, or change endpoint scope. An empty list is normal; unavailable widgets don't interrupt overview and may be retried separately.
- Non-goals: SLA timers, a remote widget provider, plugin installation, production migrations or release changes.
