import { Controller, Get, Header, Inject, NotFoundException, Param } from "@nestjs/common";
import { PrismaService } from "../common/prisma.service";

const postFields = { id: true, slug: true, title: true, content: true, updatedAt: true } as const;

function publicPost(post: { id: string; slug: string; title: string; content: string | null; updatedAt: Date }) {
  const { id, slug, title, content, updatedAt } = post;
  const excerpt = (content ?? "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().slice(0, 180);
  return { id, slug, title, content, excerpt, updatedAt };
}

@Controller("public/posts")
export class PublicPostsController {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  @Get()
  @Header("Cache-Control", "no-store")
  async list() {
    const posts = await this.prisma.post.findMany({
      where: { status: "published" },
      select: postFields,
      orderBy: [{ updatedAt: "desc" }, { id: "asc" }]
    });
    return posts.map(publicPost);
  }

  @Get(":slug")
  @Header("Cache-Control", "no-store")
  async detail(@Param("slug") slug: string) {
    const post = await this.prisma.post.findFirst({
      where: { slug, status: "published" },
      select: postFields
    });
    if (!post) throw new NotFoundException("Post not found");
    return publicPost(post);
  }
}
