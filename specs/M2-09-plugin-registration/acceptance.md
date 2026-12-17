# Evidence

Spec and regression fixtures committed at cdcecb3 before implementation. Static review only; local RED/GREEN and new CI checks not run. Prior green CI at f6c1db0 does not cover this change. See docs/plugin-registration.md for residual risks.

Fresh same-executor review: avoid unregistering existing source entries when startup fails before publication; add concurrent activation/removal, resource denial, sandbox rejection, positive surface and mutable input regression cases. Repository checkout unavailable (DNS), pnpm absent; new checks remain NOT RUN.


EXT-03/EXAMPLE-06 follow-up (2026-12-17): the webpack regression initially failed with MODULE_NOT_FOUND after a package was added only to the relocated bundle's node_modules. After retaining native runtime resolution, the relocated bundle activated the package and published its admin UI registration. The adjacent plugin registration and webpack configuration tests also passed (17 tests total). The example fixture asserts trusted mode, a runtime-compatible package export and the server-side OpenAI key variable. No external accounts or deployment were used.
