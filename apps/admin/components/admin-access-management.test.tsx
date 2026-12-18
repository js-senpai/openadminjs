// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { AdminAccessManagement } from "./admin-access-management";
import { ResourceAccessContext } from "./resource-access-context";
import { api } from "../lib/api";

vi.mock("../lib/api", () => ({ api: vi.fn() }));
afterEach(() => { cleanup(); vi.resetAllMocks(); });
it("hides access management without grants", () => {
  const view = render(<ResourceAccessContext.Provider value={{ grants: [], loading: false }}><AdminAccessManagement /></ResourceAccessContext.Provider>);
  expect(view.queryByRole("button")).toBeNull();
  expect(api).not.toHaveBeenCalled();
});
it("creates a custom role with selected permissions", async () => {
  vi.mocked(api).mockResolvedValue({ roles: [], permissions: [{ name: "posts.read", label: "Read posts" }] });
  const view = render(<ResourceAccessContext.Provider value={{ grants: ["roles.manage"], loading: false }}><AdminAccessManagement /></ResourceAccessContext.Provider>);
  await waitFor(() => expect(view.getByLabelText("Role name")).toBeTruthy());
  fireEvent.change(view.getByLabelText("Role name"), { target: { value: "writer" } });
  fireEvent.change(view.getByLabelText("Role label"), { target: { value: "Writer" } });
  fireEvent.click(view.getByLabelText(/Read posts/));
  fireEvent.submit(view.getByRole("button", { name: "Create role" }).closest("form")!);
  await waitFor(() => expect(api).toHaveBeenCalledWith("/admin/access/roles", {
    method: "POST", body: JSON.stringify({ name: "writer", label: "Writer", permissions: ["posts.read"] })
  }));
});
