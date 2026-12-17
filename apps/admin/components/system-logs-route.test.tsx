// @vitest-environment jsdom
import React from "react";
import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import SystemLogsPage from "../app/system-logs/page";

vi.mock("./app-shell", () => ({ AppShell: ({children}: {children:React.ReactNode}) => <main>{children}</main> }));
vi.mock("../lib/api", () => ({ api: vi.fn().mockResolvedValue({data:[],meta:{page:1,limit:50,total:0,pages:1}}) }));
afterEach(cleanup);

it("names the distinct start and end date fields as well as log level and search", async () => {
  const view = render(<SystemLogsPage />);
  await view.findByText("No log entries found.");
  expect(view.getByLabelText("Log level").tagName).toBe("SELECT");
  expect(view.getByLabelText("Search logs").tagName).toBe("INPUT");
  expect(view.getByLabelText("From date").getAttribute("type")).toBe("date");
  expect(view.getByLabelText("To date").getAttribute("type")).toBe("date");
});
