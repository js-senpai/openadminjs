import { BadRequestException, Inject, Injectable } from "@nestjs/common";
import { PrismaService } from "../common/prisma.service";

type Period = "7d" | "30d" | "90d";
type UserContext = { id: string; permissions: string[] };

@Injectable()
export class AdminAnalyticsService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async overview(user: UserContext, period: Period = "30d") {
    if (!["7d", "30d", "90d"].includes(period)) throw new BadRequestException("Invalid overview period");
    const has = (permission: string) => user.permissions.includes("*") || user.permissions.includes(permission);
    const from = new Date(Date.now() - (period === "7d" ? 7 : period === "90d" ? 90 : 30) * 86400000);
    const [usersTotal, postsTotal, publishedPosts, filesTotal, recentActivity, productsTotal, ordersTotal, paidOrders, pendingOrders, revenueRows] = await Promise.all([
      has("users.read") ? this.prisma.user.count() : null,
      has("posts.read") ? this.prisma.post.count() : null,
      has("posts.read") ? this.prisma.post.count({ where: { status: "published" } }) : null,
      has("files.read") ? this.prisma.fileAsset.count() : null,
      has("audit-logs.read") ? this.prisma.auditLog.findMany({
        where: { createdAt: { gte: from } }, take: 15, orderBy: { createdAt: "desc" },
        select: { id: true, action: true, resource: true, createdAt: true }
      }) : [],
      has("products.read") ? this.prisma.product.count() : null,
      has("orders.read") ? this.prisma.order.count({ where: { createdAt: { gte: from } } }) : null,
      has("orders.read") ? this.prisma.order.count({ where: { createdAt: { gte: from }, status: "paid" } }) : null,
      has("orders.read") ? this.prisma.order.count({ where: { createdAt: { gte: from }, status: "pending" } }) : null,
      has("orders.read") ? this.prisma.order.groupBy({ by: ["currency"], where: { createdAt: { gte: from }, status: "paid" }, _sum: { total: true }, orderBy: { currency: "asc" } }) : []
    ]);
    return {
      metrics: { usersTotal, postsTotal, publishedPosts, filesTotal, productsTotal, ordersTotal, paidOrders, pendingOrders },
      revenue: revenueRows.map(row => ({ currency: row.currency, amount: row._sum.total ?? 0 })),
      recentActivity,
      period,
      health: { api: "ok" }
    };
  }
}
