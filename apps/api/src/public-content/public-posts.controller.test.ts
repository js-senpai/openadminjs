import { describe, expect, it, vi } from "vitest";
import type { PrismaService } from "../common/prisma.service";
import { PublicPostsController } from "./public-posts.controller";

vi.mock("../common/prisma.service", () => ({ PrismaService: class {} }));

const updatedAt = new Date("2026-01-01");
const rows = [
  { id: "1", slug: "fresh-post", title: "Fresh post", content: "<p>Hello from CMS</p>", updatedAt, status: "draft", authorId: "private-author" },
  { id: "2", slug: "archived-post", title: "Archived post", content: null, updatedAt, status: "archived" }
];

describe("PublicPostsController", () => {
  it("list and detail reflect publishing and archiving, exposing only public fields", async () => {
    const posts = structuredClone(rows);
    const findMany = vi.fn(async ({ where }) => posts.filter(row => row.status === where.status));
    const findFirst = vi.fn(async ({ where }) => posts.find(row => row.slug === where.slug && row.status === where.status) ?? null);
    const controller = new PublicPostsController({ post: { findMany, findFirst } } as unknown as PrismaService);

    await expect(controller.list()).resolves.toEqual([]);
    await expect(controller.detail("fresh-post")).rejects.toMatchObject({ status: 404 });
    posts[0]!.status = "published";
    const publicPost = {
      id: "1", slug: "fresh-post", title: "Fresh post", excerpt: "Hello from CMS", content: "<p>Hello from CMS</p>", updatedAt
    };
    await expect(controller.list()).resolves.toEqual([publicPost]);
    await expect(controller.detail("fresh-post")).resolves.toEqual(publicPost);

    posts[0]!.status = "archived";
    await expect(controller.list()).resolves.toEqual([]);
    await expect(controller.detail("fresh-post")).rejects.toMatchObject({ status: 404 });
    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { status: "published" },
      select: { id: true, slug: true, title: true, content: true, updatedAt: true }
    }));
  });
});
