// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import Assistant from "../app/assistant/page";
import { api, ApiError } from "../lib/api";

vi.mock("./app-shell", () => ({ AppShell: ({ children }: { children: React.ReactNode }) => <main>{children}</main> }));
vi.mock("../lib/api", async importOriginal => ({
  ...await importOriginal<typeof import("../lib/api")>(), api: vi.fn(),
}));
afterEach(() => { cleanup(); vi.resetAllMocks(); });

it("clears the previous answer and explains an upstream outage without losing the new question", async () => {
  vi.mocked(api).mockResolvedValueOnce({ enabled: true }).mockResolvedValueOnce({ reply: "Answer to first question" })
    .mockRejectedValueOnce(new ApiError("Internal request failure", 502));
  const view = render(<Assistant />);
  const question = await view.findByRole("textbox", { name: "Your question" });
  fireEvent.change(question, { target: { value: "First question" } });
  fireEvent.click(view.getByRole("button", { name: "Ask" }));
  await view.findByText("Answer to first question");
  fireEvent.change(question, { target: { value: "Second question" } });
  fireEvent.click(view.getByRole("button", { name: "Ask" }));
  await view.findByRole("alert");
  expect(view.getByRole("alert").textContent).toBe("The model provider is unavailable. Try again in a moment.");
  expect((question as HTMLTextAreaElement).value).toBe("Second question");
  expect(view.queryByText("Answer to first question")).toBeNull();
});

it("offers a retry when status cannot be loaded rather than reporting that AI is disabled", async () => {
  vi.mocked(api).mockRejectedValueOnce(new ApiError("API unavailable", 502)).mockResolvedValueOnce({ enabled: true });
  const view = render(<Assistant />);
  await view.findByText("Unable to load assistant status.");
  fireEvent.click(view.getByRole("button", { name: "Retry" }));
  await waitFor(() => expect(view.getByRole("textbox", { name: "Your question" })).toBeTruthy());
});
