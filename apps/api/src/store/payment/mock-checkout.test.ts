import { afterEach, expect, it, vi } from "vitest";
import { PaymentService } from "./payment.service";
const keys = ["NODE_ENV", "PAYMENT_PROVIDER", "OPENADMIN_COMMERCE_ENABLED", "CHECKOUT_SUCCESS_URL", "CHECKOUT_CANCEL_URL"] as const;
const original = Object.fromEntries(keys.map(k => [k, process.env[k]]));
afterEach(() => { for (const k of keys) { if (original[k] === undefined) delete process.env[k]; else process.env[k] = original[k]; } });
it("rejects mock checkout in production", async () => {
  Object.assign(process.env, { NODE_ENV: "production", PAYMENT_PROVIDER: "mock", OPENADMIN_COMMERCE_ENABLED: "1" });
  const service = new PaymentService({} as never);
  await expect(service.createCheckout({}, { id: "buyer" })).rejects.toThrow();
});
it("settles an explicitly enabled development checkout once and replays the same order", async () => {
  Object.assign(process.env, { NODE_ENV: "development", PAYMENT_PROVIDER: "mock", OPENADMIN_COMMERCE_ENABLED: "1", CHECKOUT_SUCCESS_URL: "http://localhost:3001/success", CHECKOUT_CANCEL_URL: "http://localhost:3001/cancel" });
  const order = { id: "o1", status: "pending", checkoutSessionId: null as string | null, currency: "USD", total: 100, checkoutRequestHash: "", createdAt: new Date(), items: [{ name: "Item", price: 100, quantity: 1 }] };
  const orderModel = {
    findUnique: vi.fn(async () => order),
    updateMany: vi.fn(async ({ data }: { data: Partial<typeof order> }) => { Object.assign(order, data); return { count: 1 }; })
  };
  const tx = { order: orderModel, transaction: { create: vi.fn(async () => ({})) }, jobLog: { upsert: vi.fn(async () => ({})) } };
  const db = { ...tx, $transaction: async (fn: (client: typeof tx) => unknown) => fn(tx) };
  const { createHash } = await import("node:crypto");
  const body = { idempotencyKey: "unique-checkout-key", items: [{ productId: "p1", quantity: 1 }] };
  order.checkoutRequestHash = createHash("sha256").update(JSON.stringify(body.items)).digest("hex");
  const service = new PaymentService(db as never);
  const first = await service.createCheckout(body, { id: "buyer" });
  expect(await service.createCheckout(body, { id: "buyer" })).toEqual(first);
  expect(order.status).toBe("paid");
  expect(tx.transaction.create).toHaveBeenCalledTimes(1);
  expect(first.checkoutUrl).toContain("http://localhost:3001/");
});
