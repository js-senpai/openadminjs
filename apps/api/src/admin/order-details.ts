import { BadRequestException, Controller, ForbiddenException, Get, Inject, Injectable, NotFoundException, Param, UseGuards } from "@nestjs/common";
import { AuthGuard, type RequestUser } from "../common/auth.guard";
import { RequireAuthRealm } from "../common/auth-realm.decorator";
import { CurrentUser } from "../common/current-user.decorator";
import { PrismaService } from "../common/prisma.service";

@Injectable()
export class OrderDetailsService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}
  async get(id: string, user: { id: string; permissions: string[] }) {
    const has = (p: string) => user.permissions.includes("*") || user.permissions.includes(p);
    if (!has("orders.read")) throw new ForbiddenException("Missing permission");
    if (!/^[A-Za-z0-9_-]{1,128}$/.test(id)) throw new BadRequestException("Invalid order identifier");
    const order = await this.prisma.order.findUnique({
      where: { id },
      select: {
        id: true, status: true, currency: true,
        items: { take: 101, orderBy: { id: "asc" }, select: { id: true, name: true, price: true, quantity: true } },
        ...(has("transactions.read") ? { transactions: { take: 101, orderBy: { createdAt: "desc" as const }, select: { id: true, provider: true, status: true, amount: true, currency: true } } } : {})
      }
    });
    if (!order) throw new NotFoundException("Order not found");
    return {
      ...order, items: order.items.slice(0, 100), itemsTruncated: order.items.length > 100,
      ...(order.transactions ? { transactions: order.transactions.slice(0, 100), transactionsTruncated: order.transactions.length > 100 } : {})
    };
  }
}
@Controller("admin/orders")
@UseGuards(AuthGuard)
@RequireAuthRealm("admin")
export class OrderDetailsController {
  constructor(@Inject(OrderDetailsService) private readonly service: OrderDetailsService) {}
  @Get(":id/details")
  get(@Param("id") id: string, @CurrentUser() user: RequestUser) { return this.service.get(id, user); }
}
