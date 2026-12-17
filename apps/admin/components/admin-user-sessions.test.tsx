// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { AdminUserSessions } from "./admin-user-sessions";
import { ResourceAccessContext } from "./resource-access-context";
import { ApiError, api } from "../lib/api";

vi.mock("../lib/api", () => ({
  api: vi.fn(),
  ApiError: class extends Error {
    constructor(message: string, public status: number) { super(message); }
  }
}));
const request = vi.mocked(api);
const active = {id:"session-a",createdAt:"2026-12-01T12:00:00Z",lastUsedAt:"2026-12-02T12:00:00Z",expiresAt:"2026-12-08T12:00:00Z"};
const other = {...active,id:"session-b"};
const path = "/admin/users/target/sessions";
const grants = ["users.read", "users.sessions.revoke"];
function page(permissions = grants) {
  return render(<ResourceAccessContext.Provider value={{loading:false,grants:permissions}}><AdminUserSessions userId="target"/></ResourceAccessContext.Provider>);
}

beforeEach(() => { request.mockReset(); window.localStorage.clear(); });
afterEach(cleanup);

it("does not request sessions for ordinary user readers", () => {
  const ui = page(["users.read"]);
  expect(ui.queryByRole("heading")).toBeNull();
  expect(request).not.toHaveBeenCalled();
});

it("confirms one chosen session and reloads the list after success", async () => {
  request.mockResolvedValueOnce({items:[active,other],nextCursor:null}).mockResolvedValueOnce({ok:true})
    .mockResolvedValueOnce({items:[other],nextCursor:null});
  const ui=page();
  const row = (await ui.findByText("session-a")).closest("li")!;
  fireEvent.click(within(row).getByRole("button",{name:"Revoke session"}));
  expect(request).toHaveBeenCalledTimes(1);
  fireEvent.click(ui.getByRole("button",{name:"Cancel"}));
  expect(request).toHaveBeenCalledTimes(1);
  fireEvent.click(within(row).getByRole("button",{name:"Revoke session"}));
  fireEvent.click(ui.getByRole("button",{name:"Confirm revocation"}));
  await waitFor(()=>expect(ui.queryByText("session-a")).toBeNull());
  await ui.findByText("session-b");
  expect(ui.getByText("session-b")).toBeTruthy();
  expect(request.mock.calls[1]).toEqual([path+"/session-a",{method:"DELETE"}]);
  expect(ui.getByText("Session revoked.")).toBeTruthy();
});

it("loads more safely and handles a session that already ended", async () => {
  request.mockResolvedValueOnce({items:[active],nextCursor:"session-a"})
    .mockResolvedValueOnce({items:[other],nextCursor:null})
    .mockRejectedValueOnce(new ApiError("not found",404))
    .mockResolvedValueOnce({items:[],nextCursor:null});
  const ui=page();
  fireEvent.click(await ui.findByRole("button",{name:"Load more"}));
  const row = (await ui.findByText("session-b")).closest("li")!;
  expect(request.mock.calls[1]?.[0]).toBe(path+"?cursor=session-a");
  fireEvent.click(within(row).getByRole("button",{name:"Revoke session"}));
  fireEvent.click(ui.getByRole("button",{name:"Confirm revocation"}));
  expect(await ui.findByText("That session is no longer active.")).toBeTruthy();
  expect(await ui.findByText("No other active admin sessions.")).toBeTruthy();
});
