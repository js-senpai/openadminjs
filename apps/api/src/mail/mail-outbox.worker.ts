import { Inject, Injectable, Logger, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { PrismaService } from "../common/prisma.service";
import { MailService } from "./mail.service";
import { mailOutboxId, type MailEventKind } from "./mail-outbox";

@Injectable()
export class MailOutboxWorker implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(MailOutboxWorker.name);
  private timer?: ReturnType<typeof setInterval>;
  private running?: Promise<void>;
  constructor(@Inject(PrismaService) private readonly db: PrismaService, @Inject(MailService) private readonly mail: MailService) {}
  onModuleInit() {
    this.timer = setInterval(() => { void this.drain(); }, 10000);
    this.timer.unref();
    void this.drain();
  }
  async onModuleDestroy() { if (this.timer) clearInterval(this.timer); await this.running; }
  drain() {
    if (this.running) return this.running;
    this.running = this.batch().catch(() => this.logger.warn("Mail outbox unavailable")).finally(() => { this.running = undefined; });
    return this.running;
  }
  private async batch() {
    const rows = await this.db.jobLog.findMany({ where: { name: "mail.outbox", status: "mail.outbox.pending" }, orderBy: { createdAt: "asc" }, take: 50 });
    for (const row of rows) {
      const claim = await this.db.jobLog.updateMany({ where: { id: row.id, status: "mail.outbox.pending" }, data: { status: "mail.outbox.processing" } });
      if (!claim.count) continue;
      try {
        const payload = row.payload as { kind?: MailEventKind; entityId?: string } | null;
        if (!payload?.entityId || !payload.kind || !["welcome", "order-confirmation", "order-refunded"].includes(payload.kind) ||
            row.id !== mailOutboxId(payload.kind, payload.entityId)) throw Error("Invalid mail event");
        if (payload.kind === "welcome") {
          const user = await this.db.user.findUnique({ where: { id: payload.entityId } });
          if (!user || user.status !== "active") throw Error("Account unavailable");
          await this.mail.sendWelcome(user.email, user.name ?? user.email, row.id);
        } else {
          const order = await this.db.order.findUnique({ where: { id: payload.entityId }, include: { user: true } });
          if (!order || !order.user || (payload.kind === "order-refunded" ? order.status !== "refunded" : !["paid", "refund_pending", "refunded"].includes(order.status))) throw Error("Order unavailable");
          const email = order.email ?? order.user.email, name = order.user.name ?? email;
          if (payload.kind === "order-confirmation") await this.mail.sendOrderConfirmation(email, name, order.id, order.total, order.currency);
          else await this.mail.sendRefundNotification(email, name, order.id, order.total, order.currency);
        }
        await this.db.jobLog.updateMany({ where: { id: row.id, status: "mail.outbox.processing" }, data: { status: this.mail.isSimulated() ? "mail.outbox.simulated" : "mail.outbox.accepted" } });
      } catch {
        // SMTP acceptance can be ambiguous. Never automatically submit the message again.
        await this.db.jobLog.updateMany({ where: { id: row.id, status: "mail.outbox.processing" }, data: { status: "mail.outbox.review" } });
        this.logger.warn("Mail event requires operator review");
      }
    }
  }
}
