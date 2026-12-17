// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, waitFor, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import ApiTokensPage from "../app/api-tokens/page";
import { api } from "../lib/api";

vi.mock("./app-shell", () => ({ AppShell: ({children}: {children:React.ReactNode}) => <main>{children}</main> }));
vi.mock("../lib/api", () => ({ api: vi.fn() }));
afterEach(() => { cleanup(); vi.resetAllMocks(); });

it("removes only the newly issued key's copy prompt when that key is revoked", async () => {
  const old = { id:"old-token",name:"Old token",revokedAt:null };
  const fresh = { id:"new-token",name:"Fresh token",revokedAt:null };
  let rows: {id:string;name:string;revokedAt:string|null}[] = [old];
  vi.mocked(api).mockImplementation(async (path, options) => {
    if (options?.method === "POST" && path.endsWith("api-tokens")) {
      rows=[old,fresh]; return {id:fresh.id,plainToken:"local-test-value"};
    }
    if (path.endsWith("/actions/revoke")) {
      const id = path.split("/").at(-3);
      rows=rows.map(row=>row.id===id?{...row,revokedAt:new Date().toISOString()}:row);
      return {};
    }
    return {data:path.includes("audit-logs")?[]:rows,meta:{total:rows.length}};
  });
  const view=render(<ApiTokensPage />);
  await view.findByText("Old token");
  fireEvent.click(view.getByRole("button",{name:"Create token"}));
  await view.findByText("local-test-value");
  const oldRow=within(view.getByText("Old token").closest("tr")!);
  fireEvent.click(oldRow.getByRole("button",{name:"Revoke"}));
  await oldRow.findByRole("button",{name:"Revoked"});
  expect(view.getByText("local-test-value")).toBeTruthy();
  const freshRow=within(view.getByText("Fresh token").closest("tr")!);
  fireEvent.click(freshRow.getByRole("button",{name:"Revoke"}));
  await waitFor(()=>expect(view.queryByText("local-test-value")).toBeNull());
  expect(view.queryByRole("button",{name:"Copy token"})).toBeNull();
});
