import type { ResourceSeoConfig } from "@openadminjs/core";

export type PublicFieldConfig = {
  type: string;
  label?: string;
  public?: boolean;
  seo?: "title" | "description" | "image" | "slug" | "canonical";
};

export type PublicResourceConfig = {
  name: string;
  label: string;
  basePath: string;
  titleField: string;
  descriptionField?: string;
  slugField: string;
  /** Aligns with `defineResource` SEO block for hreflang, OG image, custom paths */
  seo?: ResourceSeoConfig;
  fields: Record<string, PublicFieldConfig>;
};

export type PublicRecord = Record<string, unknown> & {
  id: string;
  slug?: string;
  title?: string;
  description?: string;
  updatedAt?: string;
};

export const publicResources: PublicResourceConfig[] = [
  {
    name: "posts",
    label: "Posts",
    basePath: "/posts",
    titleField: "title",
    descriptionField: "excerpt",
    slugField: "slug",
    seo: {
      public: true,
      slugField: "slug",
      pathPattern: "/posts/:slug",
      titleField: "title",
      descriptionField: "excerpt"
    },
    fields: {
      title: { type: "text", label: "Title", public: true, seo: "title" },
      slug: { type: "slug", label: "Slug", public: false, seo: "slug" },
      excerpt: { type: "textarea", label: "Excerpt", public: true, seo: "description" },
      content: { type: "richtext", label: "Content", public: true },
      status: { type: "badge", label: "Status", public: false },
      updatedAt: { type: "datetime", label: "Updated", public: true }
    }
  }
];

export function getPublicResource(name: string): PublicResourceConfig {
  const resource = publicResources.find((item) => item.name === name);
  if (!resource) throw new Error(`Unknown public resource: ${name}`);
  return resource;
}

function publicPostsUrl(slug?: string): string {
  const origin = (process.env.API_INTERNAL_URL || "http://localhost:4000").replace(/\/$/, "");
  return origin + "/public/posts" + (slug === undefined ? "" : "/" + encodeURIComponent(slug));
}

export async function listPublicRecords(resourceName: string): Promise<PublicRecord[]> {
  if (resourceName !== "posts") return [];
  const response = await fetch(publicPostsUrl(), { cache: "no-store" });
  if (!response.ok) throw new Error("Public posts unavailable");
  return response.json() as Promise<PublicRecord[]>;
}

export async function getPublicRecord(resourceName: string, slug: string): Promise<PublicRecord | undefined> {
  if (resourceName !== "posts" || !slug) return undefined;
  const response = await fetch(publicPostsUrl(slug), { cache: "no-store" });
  if (response.status === 404) return undefined;
  if (!response.ok) throw new Error("Public posts unavailable");
  return response.json() as Promise<PublicRecord>;
}
