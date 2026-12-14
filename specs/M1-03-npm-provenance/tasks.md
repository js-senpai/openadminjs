# Tasks

- [x] Identify stale package metadata and update it.
- [x] Add portable regression and document the incident.
- [x] Map requirements to existing release gates and the new regression.
- [x] Full ordinary CI on canonical archive guard (1e9413c): 15/15 jobs passed, run 49126413032. Release-only gates still pending.
- [ ] Owner verifies npm trusted publisher bindings.
- [ ] Verify fresh registry preflight, then approved runtime-first publication and public consumer acceptance.

- [x] Add a fail-closed canonical repository guard for actual packed candidate metadata and portable/archive regressions.
- [x] Archive fixture suite and ordinary candidate matrix passed at 1e9413c (not release-only acceptance).

- [x] Add dependency-aware post-publication integrity observation and race regressions (isolated JS red/green: 7/12 then 12/12 tests).
- [x] Integrate sequencing fix after the previous full matrix completed.
- [x] Add explicit direct/staged publishing toolchain gates and portable regressions.
- [ ] Exact-head ordinary CI for combined patch; then authorized release-only validation.

- [x] Reproduce delayed public registry visibility after resource RC3 publication; prepare bounded read-only backoff (isolated JS: 15/15 tests, 97 assertions).
- [ ] Review and integrate this tooling-only follow-up after the current RC3 exact-source publication and acceptance. Real Node/CI not run on follow-up.
