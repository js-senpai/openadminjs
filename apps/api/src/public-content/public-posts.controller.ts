import { BadRequestException, Controller, Get, Header, Inject, NotFoundException, Param, Query } from "@nestjs/common";
import { PrismaService } from "../common/prisma.service";
import { publicPluginMetadata, publicPluginSitemap } from "../plugins/plugin-seo";

const PAGE_SIZE = 50;
const SITEMAP_PAGE_SIZE = 1000;
const MAX_PAGE = 1000;
const MAX_SITEMAP_PAGE = 50;
const postFields = { id: true, slug: true, title: true, content: true, updatedAt: true } as const;

function publicPost(post: { id: string; slug: string; title: string; content: string | null; updatedAt: Date }) {
  const { id, slug, title, content, updatedAt } = post;
  const excerpt = (content ?? "").replace(/<[^<>]*>/g, " ").replace(/\s+/g, " ").trim().slice(0, 180);
  return { id, slug, title, content, excerpt, updatedAt };
}

@Controller("public/posts")
export class PublicPostsController {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  @Get()
  @Header("Cache-Control", "no-store")
  async list(@Query("page") page?: string, @Query("view") view?: string) {
    if (view !== undefined && view !== "sitemap") throw new BadRequestException("Invalid public posts view");
    const maxPage = view === "sitemap" ? MAX_SITEMAP_PAGE : MAX_PAGE;
    if (page !== undefined && (typeof page !== "string" || !/^[1-9][0-9]{0,3}$/.test(page) || Number(page) > maxPage)) {
      throw new BadRequestException("Invalid public posts page");
    }
    const currentPage = page === undefined ? 1 : Number(page);
    if (view === "sitemap") {
      const rows = await this.prisma.post.findMany({
        where: { status: "published" },
        select: { id: true, slug: true, title: true, updatedAt: true },
        orderBy: { id: "asc" },
        skip: (currentPage - 1) * SITEMAP_PAGE_SIZE,
        take: SITEMAP_PAGE_SIZE
      });
      const result = [];
      for (let index = 0; index < rows.length; index += 20) {
        result.push(...await Promise.all(rows.slice(index, index + 20).map(async row => {
          const entry = await publicPluginSitemap("posts", { ...row, updatedAt: row.updatedAt.toISOString() });
          return { id: row.id, slug: row.slug, updatedAt: row.updatedAt, ...entry };
        })));
      }
      return result;
    }
    const posts = await this.prisma.post.findMany({
      where: { status: "published" },
      select: postFields,
      orderBy: [{ updatedAt: "desc" }, { id: "asc" }],
      skip: (currentPage - 1) * PAGE_SIZE,
      take: PAGE_SIZE
    });
    return posts.map(post => {
      const { id, slug, title, excerpt, updatedAt } = publicPost(post);
      return { id, slug, title, excerpt, updatedAt };
    });
  }

  @Get(":slug")
  @Header("Cache-Control", "no-store")
  async detail(@Param("slug") slug: string) {
    const post = await this.prisma.post.findFirst({
      where: { slug, status: "published" },
      select: postFields
    });
    if (!post) throw new NotFoundException("Post not found");
    const record = publicPost(post);
    const seo = await publicPluginMetadata("posts", { ...record, updatedAt: record.updatedAt.toISOString() });
    return Object.keys(seo).length ? { ...record, seo } : record;
  }
}
