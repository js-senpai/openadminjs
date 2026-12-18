// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { PublicUserCreate } from "./public-user-create";
import { ResourceAccessContext } from "./resource-access-context";
import { api } from "../lib/api";
const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("../lib/api", () => ({ api: vi.fn() }));
afterEach(() => { cleanup(); vi.resetAllMocks(); });
it("creates a public account only for authorized operators", async () => {
  const view = render(<ResourceAccessContext.Provider value={{ grants: ["users.read"], loading: false }}><PublicUserCreate /></ResourceAccessContext.Provider>);
  expect(view.queryByRole("button")).toBeNull();
  view.rerender(<ResourceAccessContext.Provider value={{ grants: ["users.manage_public"], loading: false }}><PublicUserCreate /></ResourceAccessContext.Provider>);
  fireEvent.click(view.getByRole("button", { name: "Create public account" }));
  fireEvent.change(view.getByLabelText("Email"), { target: { value: "customer@example.test" } });
  fireEvent.change(view.getByLabelText("Initial password"), { target: { value: "test-password-123" } });
  vi.mocked(api).mockResolvedValueOnce({ id: "u1" });
  fireEvent.click(view.getByRole("button", { name: "Create account" }));
  await waitFor(() => expect(router.push).toHaveBeenCalledWith("/resources/users/u1"));
  expect(api).toHaveBeenCalledWith("/admin/users/public", { method: "POST", body: JSON.stringify({ email: "customer@example.test", password: "test-password-123", requireEmailVerification: false }) });
});
