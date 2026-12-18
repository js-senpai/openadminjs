// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { OrderDetails } from "./order-details";
import { api } from "../lib/api";
vi.mock("../lib/api", () => ({ api: vi.fn() }));
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.resetAllMocks(); });
it("shows order items and requests a confirmed refund", async () => {
  vi.mocked(api).mockResolvedValueOnce({ status: "paid", currency: "USD", items: [{ id: "i", name: "Book", quantity: 2, price: 100 }], transactions: [] }).mockResolvedValueOnce({ status: "refund_pending" }).mockResolvedValueOnce({ status: "refund_pending", currency: "USD", items: [], transactions: [] });
  const view = render(<OrderDetails id="o1" canRefund />);
  await view.findByText(/Book/);
  vi.spyOn(window, "confirm").mockReturnValue(true);
  fireEvent.click(view.getByRole("button", { name: "Request refund" }));
  await waitFor(() => expect(api).toHaveBeenCalledWith("/admin/resources/orders/o1/refund", { method: "POST" }));
  await view.findByText("No items.");
});
