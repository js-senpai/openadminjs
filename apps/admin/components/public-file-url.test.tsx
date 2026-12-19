// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { PublicFileUrl } from "./public-file-url";
import { api } from "../lib/api";

vi.mock("../lib/api", () => ({ api: vi.fn() }));
afterEach(() => { cleanup(); vi.resetAllMocks(); });

it("shows the configured public URL so it can be copied into a product", async () => {
  vi.mocked(api).mockResolvedValue({ url: "https://api.example.test/store/files/f1" });
  const view = render(<PublicFileUrl id="f1" />);
  fireEvent.click(view.getByRole("button", { name: "Copy public image URL" }));
  await waitFor(() => expect(view.getByRole("status").textContent).toBe("https://api.example.test/store/files/f1"));
  expect(api).toHaveBeenCalledWith("/admin/resources/files/f1/public-url");
});

it("shows configuration errors without hiding the file record", async () => {
  vi.mocked(api).mockRejectedValue(new Error("Set PUBLIC_API_ORIGIN before publishing files"));
  const view = render(<PublicFileUrl id="f1" />);
  fireEvent.click(view.getByRole("button", { name: "Copy public image URL" }));
  await waitFor(() => expect(view.getByRole("alert").textContent).toContain("PUBLIC_API_ORIGIN"));
});
