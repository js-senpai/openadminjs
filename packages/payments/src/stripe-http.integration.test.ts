import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import Stripe from "stripe";
import { expect, it } from "vitest";
import { StripePaymentProvider } from "./index.js";

it.skipIf(process.env.OPENADMIN_STRIPE_HTTP_TEST !== "1")("uses the Stripe SDK over local HTTP for checkout and refund", async () => {
  const requests: { path: string; key: string | undefined; body: string }[] = [];
  const server = createServer(async (req, res) => {
    let body = "";
    for await (const chunk of req) body += String(chunk);
    requests.push({ path: req.url ?? "", key: req.headers["idempotency-key"] as string | undefined, body });
    res.setHeader("content-type", "application/json");
    if (req.url === "/v1/checkout/sessions") res.end(JSON.stringify({ id: "cs_fixture", url: "https://checkout.example.test/session" }));
    else if (req.url === "/v1/refunds") res.end(JSON.stringify({ id: "re_fixture", amount: 500, status: "succeeded" }));
    else res.writeHead(404).end("{}");
  });
  await new Promise<void>((resolve, reject) => { server.once("error", reject); server.listen(0, "127.0.0.1", resolve); });
  const sdk = new Stripe("sk_test_fixture", {
    host: "127.0.0.1", port: (server.address() as AddressInfo).port, protocol: "http", maxNetworkRetries: 0,
    apiVersion: "2025-02-24.acacia"
  });
  const provider = new StripePaymentProvider("sk_test_fixture", "whsec_fixture");
  // Point the real SDK at the local fixture without changing production configuration.
  (provider as unknown as { stripeInstance: Stripe }).stripeInstance = sdk;
  try {
    expect(await provider.createCheckout({
      orderId: "order-1", idempotencyKey: "checkout-fixture-001", currency: "USD",
      lineItems: [{ name: "Product", unitAmount: 500, quantity: 1 }],
      successUrl: "https://example.test/success", cancelUrl: "https://example.test/cancel"
    })).toEqual({ providerSessionId: "cs_fixture", checkoutUrl: "https://checkout.example.test/session" });
    expect(await provider.refund({ providerTransactionId: "pi_fixture", amount: 500, idempotencyKey: "refund-fixture-001" }))
      .toEqual({ providerRefundId: "re_fixture", amount: 500, status: "succeeded" });
    expect(requests.map(r => r.path)).toEqual(["/v1/checkout/sessions", "/v1/refunds"]);
    expect(requests[0]?.key).toBe("openadminjs-v1-checkout-checkout-fixture-001");
    expect(requests[1]?.key).toBe("openadminjs-v1-refund-refund-fixture-001");
    expect(new URLSearchParams(requests[0]?.body).get("metadata[orderId]")).toBe("order-1");
    expect(new URLSearchParams(requests[1]?.body).get("payment_intent")).toBe("pi_fixture");
    const payload = JSON.stringify({ id: "evt_fixture", type: "charge.refunded", data: { object: {
      metadata: { orderId: "order-1" }, amount_refunded: 500, currency: "usd"
    } } });
    const signature = sdk.webhooks.generateTestHeaderString({ payload, secret: "whsec_fixture" });
    expect(await provider.verifyWebhook(payload, signature)).toMatchObject({ type: "payment.refunded", amount: 500, orderId: "order-1" });
    await expect(provider.verifyWebhook(payload + " ", signature)).rejects.toThrow();
  } finally {
    server.closeAllConnections();
    await new Promise<void>(resolve => server.close(() => resolve()));
  }
}, 30000);
