import { expect, it, vi } from "vitest";
import { AdminAnalyticsService } from "./admin-analytics.service";
it("only queries commerce data with matching permissions and keeps currencies separate", async () => {
  const count = vi.fn().mockResolvedValue(3);
  const groupBy = vi.fn().mockResolvedValue([{ currency: "USD", _sum: { total: 123 } }, { currency: "EUR", _sum: { total: 456 } }]);
  const db = { product: { count }, order: { count, groupBy } };
  const service = new AdminAnalyticsService(db as never);
  const denied = await service.overview({ id: "u", permissions: [] }, "7d");
  expect(count).not.toHaveBeenCalled();
  expect(denied.revenue).toEqual([]);
  const result = await service.overview({ id: "u", permissions: ["orders.read", "products.read"] }, "7d");
  expect(result.revenue).toEqual([{ currency: "USD", amount: 123 }, { currency: "EUR", amount: 456 }]);
  expect(groupBy).toHaveBeenCalledWith(expect.objectContaining({ by: ["currency"], where: expect.objectContaining({ status: "paid" }) }));
});

it("rejects invalid periods before querying the database", async () => {
  const count = vi.fn();
  const service = new AdminAnalyticsService({ order: { count } } as never);
  await expect(service.overview({ id: "u", permissions: ["orders.read"] }, "all" as never)).rejects.toThrow();
  expect(count).not.toHaveBeenCalled();
});
