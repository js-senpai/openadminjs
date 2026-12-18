import { afterEach, expect, it, vi } from "vitest";
import { createHash } from "node:crypto";
import { pluginRuntime } from "../../plugins/plugin-runtime";
import { PaymentService } from "./payment.service";
import type { RegisteredPaymentProvider } from "@openadminjs/plugin-sdk";

const keys = ["PAYMENT_PROVIDER", "OPENADMIN_COMMERCE_ENABLED", "CHECKOUT_SUCCESS_URL", "CHECKOUT_CANCEL_URL", "NODE_ENV"];
const previous = Object.fromEntries(keys.map(k => [k, process.env[k]]));
afterEach(() => {
  pluginRuntime.removeBySource("fixture");
  pluginRuntime.removeBySource("invalid");
  pluginRuntime.removeBySource("other");
  for (const key of keys) if (previous[key] === undefined) delete process.env[key]; else process.env[key] = previous[key];
});
function fixture() {
  Object.assign(process.env, { PAYMENT_PROVIDER: "example-pay", OPENADMIN_COMMERCE_ENABLED: "1", NODE_ENV: "test", CHECKOUT_SUCCESS_URL: "https://shop.example/success", CHECKOUT_CANCEL_URL: "https://shop.example/cancel" });
  const provider = { name: "example-pay", signatureHeader: "x-example-signature", createCheckout: vi.fn(async () => ({ checkoutUrl: "https://pay.example/session", providerSessionId: "session1" })),
    verifyWebhook: vi.fn(async () => ({ type: "payment.succeeded", orderId: "o1", providerEventId: "event1", providerSessionId: "session1", providerTransactionId: "tx1", amount: 100, currency: "USD", raw: {} })),
    refund: vi.fn(async () => ({ providerRefundId: "refund1", amount: 100, status: "pending" })) } as unknown as RegisteredPaymentProvider;
  pluginRuntime.register("fixture", { paymentProviders: [provider] });
  const body = { idempotencyKey: "unique-checkout-key", items: [{ productId: "p1", quantity: 1 }] };
  const order = { id: "o1", status: "pending", paymentProvider: "example-pay", checkoutSessionId: null as string | null, paymentIntentId: null as string | null,
    checkoutRequestHash: createHash("sha256").update(JSON.stringify(body.items)).digest("hex"), createdAt: new Date(), currency: "USD", total: 100, items: [{ name: "Item", price: 100, quantity: 1 }] };
  const model = { findUnique: vi.fn(async () => ({ ...order })), updateMany: vi.fn(async ({ data }: { data: Partial<typeof order> }) => { Object.assign(order, data); return { count: 1 }; }) };
  const tx = { order: model, webhookLog: { create: vi.fn() }, transaction: { create: vi.fn() }, auditLog: { create: vi.fn() }, jobLog: { upsert: vi.fn() } };
  const db = { ...tx, $transaction: async (fn: (value: typeof tx) => unknown) => fn(tx) };
  return { provider, order, body, tx, service: new PaymentService(db as never) };
}
it("routes checkout, verified settlement and refund through the persisted provider", async () => {
  const { provider, order, body, tx, service } = fixture();
  expect(await service.createCheckout(body, { id: "buyer" })).toEqual({ orderId: "o1", checkoutUrl: "https://pay.example/session" });
  expect(order.checkoutSessionId).toBe("example-pay:session1");
  await service.handleWebhook("example-pay", Buffer.from("{}"), "signed");
  expect(order.status).toBe("paid");
  expect(order.paymentIntentId).toBe("example-pay:tx1");
  process.env.PAYMENT_PROVIDER = "stripe";
  expect(await service.refundOrder("o1", "actor")).toMatchObject({ status: "refund_pending" });
  expect(provider.refund).toHaveBeenCalledWith(expect.objectContaining({ providerTransactionId: "tx1", amount: 100, idempotencyKey: expect.any(String) }));
  expect(tx.transaction.create).toHaveBeenCalledTimes(1);
});
it("rejects mismatched signed events and provider switches", async () => {
  const { provider, order, body, service } = fixture();
  order.checkoutSessionId = "example-pay:session1";
  vi.mocked(provider.verifyWebhook).mockResolvedValueOnce({ type: "payment.succeeded", orderId: "o1", providerEventId: "event", providerSessionId: "session1", providerTransactionId: "tx1", amount: 99, currency: "USD", raw: {} });
  await expect(service.handleWebhook("example-pay", Buffer.from("{}"), "signed")).rejects.toThrow();
  expect(order.status).toBe("pending");
  order.paymentProvider = "stripe";
  await expect(service.createCheckout(body, { id: "buyer" })).rejects.toThrow();
});
it("rejects duplicate, reserved and undeclared providers", () => {
  const { provider } = fixture();
  expect(() => pluginRuntime.register("other", { paymentProviders: [provider] })).toThrow();
  expect(() => pluginRuntime.register("other", { paymentProviders: [{ ...provider, name: "stripe" }] })).toThrow();
  process.env.PAYMENT_PROVIDER = "missing";
  expect(() => new PaymentService({} as never).signatureHeader("missing")).toThrow();
});
it("rejects adapters without string identifiers or signature headers", () => {
  const { provider } = fixture();
  expect(() => pluginRuntime.register("invalid", { paymentProviders: [{ ...provider, name: undefined } as never] })).toThrow();
  expect(() => pluginRuntime.register("invalid", { paymentProviders: [{ ...provider, name: "other-pay", signatureHeader: undefined } as never] })).toThrow();
});
