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

it("refreshes the administrator role options after creating a custom role", async () => {
  let roleReads = 0;
  vi.mocked(api).mockImplementation(async (path) => {
    if (path === "/admin/access/roles") {
      roleReads++;
      return roleReads === 1
        ? { roles: [], permissions: [] }
        : { roles: [{ id: "role-1", name: "store-manager", label: "Store Manager", builtIn: false, assignable: true, permissions: [] }], permissions: [] };
    }
    if (path === "/admin/access/users") return { users: [], nextCursor: null };
    return {};
  });
  const view = render(<ResourceAccessContext.Provider value={{ grants: ["roles.manage", "users.manage_admin"], loading: false }}><AdminAccessManagement /></ResourceAccessContext.Provider>);
  await waitFor(() => expect(view.getByRole("button", { name: "Create role" })).toBeTruthy());
  fireEvent.change(view.getByLabelText("Role name"), { target: { value: "store-manager" } });
  fireEvent.change(view.getByLabelText("Role label"), { target: { value: "Store Manager" } });
  fireEvent.submit(view.getByRole("button", { name: "Create role" }).closest("form")!);
  await waitFor(() => expect(view.getByLabelText("Store Manager")).toBeTruthy());
  expect(roleReads).toBeGreaterThan(1);
});
