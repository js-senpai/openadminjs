// @vitest-environment jsdom
import React from "react";
import { cleanup, render, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import PluginExtensionPage from "./page";
import { api } from "../../../../lib/api";

vi.mock("next/navigation", () => ({ useParams: () => ({ id: "bad-action" }) }));
vi.mock("../../../../components/app-shell", () => ({ AppShell: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock("../../../../lib/api", () => ({ api: vi.fn() }));
afterEach(() => { cleanup(); vi.resetAllMocks(); });

it("explains why an invalid plugin action is disabled", async () => {
  vi.mocked(api).mockResolvedValue([{ plugin: "com.example", id: "bad-action", title: "Action", kind: "action", routeError: "Plugin action has no valid top-level route.", method: "POST" }]);
  const view = render(<PluginExtensionPage />);
  await waitFor(() => expect(view.getByRole("alert").textContent).toContain("top-level route"));
  expect((view.getByRole("button", { name: "Run action" }) as HTMLButtonElement).disabled).toBe(true);
});
