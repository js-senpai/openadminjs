import { listPublicSitemapRecords } from "../../lib/openadmin-client";
import { absoluteUrl, safePublicPath, sitemapXml } from "../../lib/seo";

export const dynamic = "force-dynamic";

export async function GET() {
  const posts = await listPublicSitemapRecords();
  const urls = [
    { loc: absoluteUrl("/") },
    { loc: absoluteUrl("/posts") },
    ...posts.map((post) => ({
      loc: absoluteUrl(safePublicPath(post.seoPath) ? post.seoPath : `/posts/${encodeURIComponent(post.slug ?? post.id)}`),
      lastmod: typeof post.seoLastModified === "string" ? post.seoLastModified : post.updatedAt
    }))
  ];

  return new Response(sitemapXml(urls), {
    headers: {
      "content-type": "application/xml"
    }
  });
}
