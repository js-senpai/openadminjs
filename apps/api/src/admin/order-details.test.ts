import { expect, it, vi } from "vitest";
import { OrderDetailsService } from "./order-details";
it("requires order read and only selects transactions for authorized readers", async () => {
  const find = vi.fn().mockResolvedValue({ id: "o", items: [] });
  const service = new OrderDetailsService({ order: { findUnique: find } } as never);
  await expect(service.get("o", { id: "u", permissions: [] })).rejects.toThrow();
  expect(find).not.toHaveBeenCalled();
  await service.get("o", { id: "u", permissions: ["orders.read"] });
  expect(find.mock.calls[0]?.[0].select).not.toHaveProperty("transactions");
  await service.get("o", { id: "u", permissions: ["orders.read", "transactions.read"] });
  expect(find.mock.calls[1]?.[0].select).toHaveProperty("transactions");
});
