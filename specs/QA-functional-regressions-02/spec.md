# QA functional regressions: integers, public content, and publication consumers

- AC-01: price-in-cents and generated Prisma Int fields reject decimal text rather than truncating it when saved via create, edit, inline edit or the API. Float fields retain their existing semantics.
- AC-02: a draft or archived post is not public; published posts are immediately reflected in the public pages and sitemap using the database-backed API.
- AC-03: independently installed npm consumers validate archive identity on npm 10/11 and compile runtime public declaration usage under strict NodeNext without skipLibCheck.

Non-goals: moving existing SQLite decimals to a new representation, changing privilege requirements, or substituting local provider emulators for live Stripe/AI acceptance.
