import { buildSeoPagePayload } from "@openadminjs/core";
import type { Metadata } from "next";
import type { PublicRecord, PublicResourceConfig } from "./openadmin-client";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3001";

export function absoluteUrl(path: string): string {
  return new URL(path, siteUrl).toString();
}

export function metadataForRecord(resource: PublicResourceConfig, record: PublicRecord): Metadata {
  const payload = buildSeoPagePayload({
    siteUrl,
    basePath: resource.basePath,
    seo: resource.seo,
    record: record as Record<string, unknown>,
    resourceLabel: resource.label
  });

  const overrides = record.seo && typeof record.seo === "object" ? record.seo as Record<string, unknown> : {};
  const title = typeof overrides.title === "string" ? overrides.title : payload.title;
  const description = typeof overrides.description === "string" ? overrides.description : payload.description;
  const canonical = safePublicPath(overrides.canonical) ? absoluteUrl(overrides.canonical as string) : payload.canonicalUrl;
  const ogImages = payload.openGraph.images?.map((img) => img.url).filter(Boolean);

  return {
    title,
    description,
    alternates: {
      canonical,
      ...(payload.alternates?.languages ? { languages: payload.alternates.languages } : {})
    },
    openGraph: {
      title: typeof overrides.title === "string" ? title : payload.openGraph.title,
      description,
      url: canonical,
      type: payload.openGraph.type as "article",
      ...(ogImages?.length ? { images: ogImages } : {})
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      ...(ogImages?.[0] ? { images: [ogImages[0]] } : {})
    }
  };
}

export function safePublicPath(value: unknown): value is string {
  return typeof value === "string" && value.startsWith("/") && !value.startsWith("//") &&
    !/[\\\x00-\x20?#]/.test(value) && !value.split("/").some(part => part === "." || part === "..");
}

export function sitemapXml(urls: Array<{ loc: string; lastmod?: string }>): string {
  const escape = (value: string) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
  const items = urls
    .map((url) => {
      const lastmod = url.lastmod ? `<lastmod>${escape(url.lastmod)}</lastmod>` : "";
      return `<url><loc>${escape(url.loc)}</loc>${lastmod}</url>`;
    })
    .join("");
  return `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${items}</urlset>`;
}
