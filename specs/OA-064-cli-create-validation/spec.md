# OA-064: Validate CLI scaffold inputs before writing files

## Problem
The create command reports success for invalid API ports and administrator emails. Repeated database options can surface a JavaScript type error instead of a CLI diagnostic.

## Acceptance
- AC-01: Reject malformed email and ports outside 1–65535 before a scaffold is written. Valid values, including boundary ports, remain usable.
- AC-02: Reject repeated database or package-manager flags, including mixed aliases, with actionable diagnostics. Reject a flag with no value without a JavaScript type error.
- AC-03: Preserve non-interactive scaffolding, omitted defaults, package-manager selection, and supported database aliases.

- AC-04: Validate the resolved administrator email in linear time while preserving the existing separator, whitespace and default rules.

## Non-goals
Changing runtime authentication, UI, default ports, release versions, or publishing artifacts.
