// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import ResetPassword from "./page";
import { middleware } from "../../middleware";
import { NextRequest } from "next/server";

afterEach(() => { cleanup(); vi.unstubAllGlobals(); history.replaceState(null, "", "/"); });

it("lets a signed-out user open the emailed page", () => {
  const res = middleware(new NextRequest("https://admin.example.test/reset-password?token=fixture-token"));
  expect(res.headers.get("location")).toBeNull();
});
it("submits the emailed token without putting it in a new URL", async () => {
  history.replaceState(null, "", "/reset-password?token=fixture-token");
  const request = vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify({ ok: true })));
  vi.stubGlobal("fetch", request);
  const page = render(<React.StrictMode><ResetPassword/></React.StrictMode>);
  fireEvent.change(await page.findByLabelText("New password"), { target: { value: "fixture-next-password" } });
  fireEvent.change(page.getByLabelText("Confirm new password"), { target: { value: "fixture-next-password" } });
  fireEvent.submit(page.getByLabelText("New password").closest("form")!);
  await waitFor(() => expect(page.getByRole("status").textContent).toContain("Password updated"));
  expect(page.getByRole("link", { name: "Back to sign in" }).getAttribute("href")).toBe("/login");
  expect(request).toHaveBeenCalledTimes(1);
  const [path, init] = request.mock.calls[0]!;
  expect(path).toBe("/api/auth/password/reset");
  expect(init?.method).toBe("POST");
  expect(JSON.parse(String(init?.body))).toEqual({ token: "fixture-token", password: "fixture-next-password" });
  expect(window.location.search).not.toContain("fixture-token");
});
it("refuses mismatched passwords without sending the request", async () => {
  history.replaceState(null, "", "/reset-password?token=fixture-token");
  const request = vi.fn<typeof fetch>();
  vi.stubGlobal("fetch", request);
  const page = render(<ResetPassword/>);
  fireEvent.change(await page.findByLabelText("New password"), { target: { value: "fixture-next-password" } });
  fireEvent.change(page.getByLabelText("Confirm new password"), { target: { value: "fixture-different-password" } });
  fireEvent.submit(page.getByLabelText("New password").closest("form")!);
  expect(page.getByRole("alert").textContent).toContain("do not match");
  expect(request).not.toHaveBeenCalled();
});
it("offers a new request when the email link is incomplete", async () => {
  history.replaceState(null, "", "/reset-password");
  const page = render(<ResetPassword/>);
  expect((await page.findByRole("link", { name: "Request a new link" })).getAttribute("href")).toBe("/forgot-password");
  expect(page.queryByLabelText("New password")).toBeNull();
});
