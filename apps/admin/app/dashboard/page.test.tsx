// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import DashboardPage from "./page";
import { api } from "../../lib/api";

vi.mock("../../components/app-shell", () => ({
  AppShell: ({ children }: { children: React.ReactNode }) => <main>{children}</main>
}));
vi.mock("../../lib/api", () => ({ api: vi.fn() }));
const request = vi.mocked(api);
const overview = { metrics: { usersTotal: 7 }, recentActivity: [] };
beforeEach(() => vi.stubGlobal("React", React));
afterEach(() => { cleanup(); localStorage.clear(); vi.resetAllMocks(); vi.unstubAllGlobals(); });

it("shows the selected language for the overview period controls", async () => {
  localStorage.setItem("openadminjs.locale", "ru");
  request.mockImplementation(async path => path === "/admin/plugins/widgets" ? [] : overview);
  const view = render(<DashboardPage />);
  expect(await view.findByRole("combobox", { name: "Период" })).toBeTruthy();
  expect(view.getByRole("option", { name: "7 дней" })).toBeTruthy();
  localStorage.clear();
});

it("shows a server-listed widget as text without rendering raw configuration", async () => {
  request.mockImplementation(async path => path === "/admin/plugins/widgets"
    ? [{ id: "ops-health", title: "Ops Health", config: { metric: "queueLag", privateNote: "Not dashboard content" } }]
    : overview);
  const view = render(<DashboardPage />);
  expect(await view.findByRole("heading", { name: "Ops Health" })).toBeTruthy();
  expect(view.queryByText("Not dashboard content")).toBeNull();
  expect(view.getByRole("link", { name: /Users/ }).textContent).toContain("7");
});

it("keeps the overview usable when the optional widget request fails and retries widgets alone", async () => {
  request.mockImplementation(async path => {
    if (path === "/admin/plugins/widgets") throw new Error("fixture upstream detail");
    return overview;
  });
  const view = render(<DashboardPage />);
  const retry = await view.findByRole("button", { name: "Retry widgets" });
  expect(view.getByRole("link", { name: /Users/ })).toBeTruthy();
  expect(view.queryByText("fixture upstream detail")).toBeNull();
  request.mockImplementation(async path => path === "/admin/plugins/widgets" ? [] : overview);
  fireEvent.click(retry);
  await waitFor(() => expect(view.queryByRole("button", { name: "Retry widgets" })).toBeNull());
  expect(request.mock.calls.filter(([path]) => path.startsWith("/admin/resources/overview"))).toHaveLength(1);
});
