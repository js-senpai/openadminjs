# Implementation plan

Use the Nest watch compiler for metadata parity. Keep account operations separate from generic user writes and restrict targets to public-only identities. Add read-only order projections and reuse the existing refund authorization. Keep Stripe reconciliation unchanged and isolate mock settlement to explicitly enabled non-production operation. Add permission-filtered overview queries and reuse existing locale and form infrastructure. Test negative cases, scoped packages and scaffold output. Roll back by reverting the branch changes. No schema migration is planned.
