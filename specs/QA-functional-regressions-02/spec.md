# QA functional regressions: integers, public content, and publication consumers

- AC-01: price-in-cents and generated Prisma Int fields reject decimal text rather than truncating it when saved via create, edit, inline edit or the API. Float fields retain their existing semantics.
- AC-02: a draft or archived post is not public; published posts are immediately reflected in the public pages and sitemap using the database-backed API.
- AC-03: independently installed npm consumers validate archive identity on npm 10/11 and compile runtime public declaration usage under strict NodeNext without skipLibCheck.
- AC-04: generated Prisma Int fields carry signed 32-bit bounds; form and inline payload validation honors numeric min/max metadata, and the API rejects out-of-range configured values before persistence. Unbounded float fields remain unchanged.
- AC-05: the new, not-yet-released public posts endpoint returns bounded summary arrays (50 records, pages 1–1000) without full content. Invalid pages/views fail before querying. Detail retains full content and publication checks. The web posts index exposes paging; the sitemap reads compact projections in batches of 1,000 and respects the 50,000 URL protocol ceiling.

Non-goals: moving existing SQLite decimals to a new representation, changing privilege requirements, or substituting local provider emulators for live Stripe/AI acceptance.
