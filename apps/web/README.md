# OpenAdminJS Web Layer

This folder is part of the generated application, not the library marketing site.

Use it for:

- public frontend pages powered by OpenAdminJS API/resource metadata;
- custom pages for entities created in the admin;
- SEO metadata, canonical URLs, robots and sitemap generation;
- field-level public rendering where you choose which resource fields appear on each page.

The marketing landing/docs site for GitHub Pages lives in `/site`.

## Public posts

The home page, posts index, post details, and sitemap read published posts from
the running API. Set server-only `API_INTERNAL_URL` in the web app when the API
is not at `http://localhost:4000`. No admin token is required by these public
routes, and draft or archived posts do not appear. The public web build does
not require a running API; the deployed web app does.

The generated web app serves `/sitemap.xml` from its public web server (port
3001 by default). The API and admin servers do not mount that route.

The public posts endpoint returns at most 50 published summaries per request.
Use `?page=2` (pages 1–1000) for the next page; full content is available from
`/public/posts/:slug`. The sitemap uses `?view=sitemap&page=1` with 1,000 compact
URL records per page, up to 49,998 post URLs plus the two static routes.
Larger sites should implement a sitemap index with multiple sitemap files.
List paging is offset-based and may shift if posts are published or edited concurrently.
