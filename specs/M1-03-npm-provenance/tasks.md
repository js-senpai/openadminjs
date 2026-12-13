# Tasks

- [x] Identify stale package metadata and update it.
- [x] Add portable regression and document the incident.
- [x] Map requirements to existing release gates and the new regression.
- [ ] Verify draft CI and full new candidate acceptance.
- [ ] Owner verifies npm trusted publisher bindings.
- [ ] Verify fresh registry preflight, then approved runtime-first publication and public consumer acceptance.

- [x] Add a fail-closed canonical repository guard for actual packed candidate metadata and portable/archive regressions.
- [ ] Execute the archive fixture suite and exact-head full release acceptance.

- [x] Add dependency-aware post-publication integrity observation and race regressions (isolated JS red/green: 7/12 then 12/12 tests).
- [ ] Integrate and run real Node release suite after current full matrix completes.
