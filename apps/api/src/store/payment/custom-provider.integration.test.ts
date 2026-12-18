import { createHash, randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { expect, it, vi } from "vitest";
import type { RegisteredPaymentProvider } from "@openadminjs/plugin-sdk";
import { pluginRuntime } from "../../plugins/plugin-runtime";
import { PaymentService } from "./payment.service";
import { mailOutboxId } from "../../mail/mail-outbox";

it.skipIf(process.env.OPENADMIN_PAYMENT_PROVIDER_DB_TEST !== "1")("reconciles a custom gateway against disposable PostgreSQL", async () => {
  if (!/^postgres(?:ql)?:\/\/openadminjs:openadminjs@localhost:5432\/openadminjs(?:\?|$)/.test(process.env.DATABASE_URL ?? "")) throw Error("Disposable CI PostgreSQL required");
  const db = new PrismaClient();
  const suffix = randomUUID();
  let userId = "", productId = "";
  const eventIds: string[] = [];
  const provider: RegisteredPaymentProvider = {
    name: "qa-gateway", signatureHeader: "x-qa-signature",
    async createCheckout(input) { return { checkoutUrl: "https://gateway.example/" + input.orderId, providerSessionId: "session-" + input.orderId }; },
    async verifyWebhook(raw, signature) { if (signature !== "fixture") throw Error("Invalid signature"); return JSON.parse(raw.toString()) as Awaited<ReturnType<RegisteredPaymentProvider["verifyWebhook"]>>; },
    async refund(input) { return { providerRefundId: "refund-" + input.providerTransactionId, amount: input.amount!, status: "pending" }; }
  };
  try {
    vi.stubEnv("PAYMENT_PROVIDER", provider.name); vi.stubEnv("OPENADMIN_COMMERCE_ENABLED", "1");
    vi.stubEnv("CHECKOUT_SUCCESS_URL", "https://shop.example/success"); vi.stubEnv("CHECKOUT_CANCEL_URL", "https://shop.example/cancel");
    pluginRuntime.register("qa-fixture", { paymentProviders: [provider] });
    userId = (await db.user.create({ data: { email: suffix + "@example.test", passwordHash: "fixture" } })).id;
    productId = (await db.product.create({ data: { name: "Fixture", slug: suffix, price: 100, currency: "USD" } })).id;
    const service = new PaymentService(db as never);
    const body = { idempotencyKey: "fixture-checkout-" + suffix, items: [{ productId, quantity: 1 }] };
    const checkouts = await Promise.all([service.createCheckout(body, { id: userId }), service.createCheckout(body, { id: userId })]);
    expect(checkouts[0]).toEqual(checkouts[1]);
    const orderId = checkouts[0]!.orderId;
    const event = { type: "payment.succeeded", orderId, providerSessionId: "session-" + orderId, providerTransactionId: "transaction-" + orderId, amount: 100, currency: "USD", providerEventId: suffix + "-paid", raw: {} };
    const deliver = async (value: typeof event) => {
      eventIds.push(createHash("sha256").update(provider.name + ":" + value.providerEventId).digest("hex"));
      return service.handleWebhook(provider.name, Buffer.from(JSON.stringify(value)), "fixture");
    };
    await expect(service.handleWebhook(provider.name, Buffer.from(JSON.stringify(event)), "invalid")).rejects.toThrow();
    await deliver(event);
    expect(await deliver(event)).toMatchObject({ duplicate: true });
    vi.stubEnv("PAYMENT_PROVIDER", "stripe");
    expect(await service.refundOrder(orderId, userId)).toMatchObject({ status: "refund_pending" });
    await deliver({ ...event, type: "payment.refunded", providerEventId: suffix + "-refund" });
    expect(await db.order.findUniqueOrThrow({ where: { id: orderId } })).toMatchObject({ paymentProvider: provider.name, status: "refunded" });
    expect(await db.transaction.count({ where: { orderId } })).toBe(2);
  } finally {
    pluginRuntime.removeBySource("qa-fixture"); vi.unstubAllEnvs();
    try {
      if (userId) {
        const orders = await db.order.findMany({ where: { userId }, select: { id: true } });
        const ids = orders.map(order => order.id);
        await db.jobLog.deleteMany({ where: { id: { in: ids.flatMap(id => [mailOutboxId("order-confirmation", id), mailOutboxId("order-refunded", id)]) } } });
        await db.transaction.deleteMany({ where: { orderId: { in: ids } } });
        await db.orderItem.deleteMany({ where: { orderId: { in: ids } } });
        await db.order.deleteMany({ where: { id: { in: ids } } });
        await db.auditLog.deleteMany({ where: { userId } });
        await db.user.deleteMany({ where: { id: userId } });
      }
      if (productId) await db.product.deleteMany({ where: { id: productId } });
      if (eventIds.length) await db.webhookLog.deleteMany({ where: { providerEventId: { in: eventIds } } });
    } finally { await db.$disconnect(); }
  }
}, 30000);
