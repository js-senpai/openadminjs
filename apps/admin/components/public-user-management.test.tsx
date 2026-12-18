// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { PublicUserManagement } from "./public-user-management";
import { api } from "../lib/api";
vi.mock("../lib/api", () => ({ api: vi.fn(), ApiError: class extends Error {} }));
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.resetAllMocks(); });
it("confirms and blocks a public account", async () => {
  vi.mocked(api).mockResolvedValueOnce({ status: "active" }).mockResolvedValueOnce({ status: "blocked" });
  vi.spyOn(window, "confirm").mockReturnValue(true);
  const view = render(<PublicUserManagement id="u1" />);
  fireEvent.click(await view.findByRole("button", { name: "Block account" }));
  await view.findByRole("button", { name: "Restore account" });
  expect(api).toHaveBeenCalledWith("/admin/users/u1/management", { method: "PATCH", body: JSON.stringify({ status: "blocked" }) });
});
it("keeps the current status when a mutation fails", async () => {
  vi.mocked(api).mockResolvedValueOnce({ status: "active" }).mockRejectedValueOnce(new Error("Unavailable"));
  vi.spyOn(window, "confirm").mockReturnValue(true);
  const view = render(<PublicUserManagement id="u1" />);
  fireEvent.click(await view.findByRole("button", { name: "Block account" }));
  await waitFor(() => expect(view.getByRole("alert").textContent).toContain("Unavailable"));
  expect(view.getByRole("button", { name: "Block account" })).toBeTruthy();
});

it("resets a public password without retaining it in the form", async () => {
  vi.mocked(api).mockResolvedValueOnce({ status: "active", name: "Customer" }).mockResolvedValueOnce({ ok: true });
  const view = render(<PublicUserManagement id="u1" />);
  const password = await view.findByLabelText("New password") as HTMLInputElement;
  fireEvent.change(password, { target: { value: "test-password-123" } });
  fireEvent.click(view.getByRole("button", { name: "Reset password" }));
  await view.findByRole("status");
  expect(password.value).toBe("");
  expect(api).toHaveBeenCalledWith("/admin/users/u1/management", { method: "PATCH", body: JSON.stringify({ password: "test-password-123" }) });
});

it("confirms deletion only for an authorized blocked account", async () => {
  vi.mocked(api).mockResolvedValueOnce({ status: "blocked", canDelete: true }).mockResolvedValueOnce({ ok: true });
  vi.spyOn(window, "confirm").mockReturnValue(true);
  const view = render(<PublicUserManagement id="u1" />);
  fireEvent.click(await view.findByRole("button", { name: "Delete account" }));
  await view.findByRole("status");
  expect(api).toHaveBeenCalledWith("/admin/users/u1/management", { method: "DELETE" });
});
