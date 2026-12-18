// @vitest-environment jsdom
import React from "react";
import { act, cleanup, fireEvent, render, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ResourceForm } from "./resource-form";
import { api, type ResourceMeta } from "../lib/api";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));
vi.mock("../lib/api", () => ({ api: vi.fn() }));
const resource: ResourceMeta = { name: "posts", label: "Posts", permissions: { create: "posts.create", update: "posts.update" }, fields: { title: { type: "text", required: true }, metadata: { type: "json" } } };
afterEach(() => { cleanup(); vi.resetAllMocks(); });
it("shows file metadata and uploads without manual fields", async () => {
  vi.mocked(api).mockResolvedValue({ id: "file1" });
  const files: ResourceMeta = { name: "files", label: "Files", permissions: { create: "files.create" }, fields: {
    filename: { type: "text", required: true }, path: { type: "text", required: true },
    mimeType: { type: "text", required: true }, size: { type: "number", required: true }
  } };
  const view = render(<ResourceForm resource={files} mode="create" />);
  fireEvent.change(view.getByLabelText("Upload file"), { target: { files: [new File(["hello"], "hello.txt", { type: "text/plain" })] } });
  expect(view.getByText(/hello.txt/)).toBeTruthy();
  expect(view.getByText(/text\/plain/)).toBeTruthy();
  expect(view.queryByLabelText("Path")).toBeNull();
  fireEvent.submit(view.getByRole("button", { name: "Save changes" }).closest("form")!);
  await waitFor(() => expect(api).toHaveBeenCalledWith("/admin/resources/files/upload", {
    method: "POST", body: JSON.stringify({ filename: "hello.txt", mimeType: "text/plain", contentBase64: "aGVsbG8=" })
  }));
});
it("does not submit invalid JSON and focuses the first invalid field", async () => {
  const view = render(<ResourceForm resource={resource} mode="create" />);
  fireEvent.change(view.getByLabelText(/title/i), { target: { value: "Post" } });
  fireEvent.change(view.getByLabelText(/metadata/i), { target: { value: "{" } });
  fireEvent.click(view.getByRole("button", { name: "Save changes" }));
  await waitFor(() => expect(view.getByRole("alert").textContent).toContain("validation"));
  expect(api).not.toHaveBeenCalled();
  expect(document.activeElement).toBe(view.getByLabelText(/metadata/i));
});
it("keeps an in-flight submit single-flight", async () => {
  let finish!: (value: unknown) => void;
  vi.mocked(api).mockImplementation(() => new Promise(resolve => { finish = resolve; }));
  const view = render(<ResourceForm resource={resource} mode="create" />);
  fireEvent.change(view.getByLabelText(/title/i), { target: { value: "Post" } });
  const form = view.getByRole("button", { name: "Save changes" }).closest("form")!;
  fireEvent.submit(form); fireEvent.submit(form);
  expect(api).toHaveBeenCalledTimes(1);
  finish({ id: "1" });
  await waitFor(() => expect(view.getByRole("button", { name: "Save changes" })).toBeTruthy());
});
it("does not enable edit before record data is available", () => {
  const view = render(<ResourceForm resource={resource} mode="edit" recordId="1" initialData={null} />);
  expect((view.getByRole("button", { name: "Save changes" }) as HTMLButtonElement).disabled).toBe(true);
  expect(api).not.toHaveBeenCalled();
});

it("shows server validation for visible fields and retains entered values", async () => {
  vi.mocked(api).mockRejectedValue(Object.assign(new Error("Validation failed"), { fieldErrors: { title: ["Already exists"], hidden: ["Hidden issue"] } }));
  const view = render(<ResourceForm resource={resource} mode="create" />);
  const title = view.getByLabelText(/title/i) as HTMLInputElement;
  fireEvent.change(title, { target: { value: "Existing" } });
  fireEvent.click(view.getByRole("button", { name: "Save changes" }));
  // The field error renders before the effect restores focus after submission.
  await waitFor(() => {
    expect(view.getByText("Already exists")).toBeTruthy();
    expect(document.activeElement).toBe(title);
  });
  expect(title.value).toBe("Existing");
  expect(title.getAttribute("aria-invalid")).toBe("true");
  expect(view.queryByText("Hidden issue")).toBeNull();
});

const withRelation: ResourceMeta = { ...resource, fields: { categoryId: { type: "relation", label: "Category", resource: "categories" } } };
it("bounds relation searches and ignores superseded results", async () => {
  let finish!: (value: unknown) => void;
  vi.mocked(api).mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
  vi.mocked(api).mockResolvedValueOnce({ data: [{ id: "new", name: "Fresh result" }] }).mockResolvedValueOnce({ name: "Fresh result" });
  const view = render(<ResourceForm resource={withRelation} mode="create" />);
  fireEvent.click(view.getByLabelText("Category"));
  await waitFor(() => expect(api).toHaveBeenCalledTimes(1));
  expect(vi.mocked(api).mock.calls[0]?.[0]).toContain("limit=20");
  const firstSignal = vi.mocked(api).mock.calls[0]?.[1]?.signal;
  fireEvent.change(view.getByRole("searchbox"), { target: { value: "fresh" } });
  await waitFor(() => expect(view.getByRole("button", { name: "Fresh result" })).toBeTruthy());
  expect(firstSignal?.aborted).toBe(true);
  expect(vi.mocked(api).mock.calls[1]?.[0]).toContain("limit=20&search=fresh");
  await act(async () => { finish({ data: [{ id: "old", name: "Stale result" }] }); });
  expect(view.queryByText("Stale result")).toBeNull();
  fireEvent.click(view.getByRole("button", { name: "Fresh result" }));
  expect(view.queryByRole("searchbox")).toBeNull();
  expect(document.activeElement).toBe(view.getByLabelText("Category"));
});
it("distinguishes relation failures from empty results and retries", async () => {
  vi.mocked(api).mockRejectedValueOnce(new Error("Unavailable")).mockResolvedValueOnce({ data: [] });
  const view = render(<ResourceForm resource={withRelation} mode="create" />);
  fireEvent.click(view.getByLabelText("Category"));
  await waitFor(() => expect(view.getByText("Could not load records.")).toBeTruthy());
  expect(view.queryByText("No records found")).toBeNull();
  fireEvent.click(view.getByRole("button", { name: "Retry" }));
  await waitFor(() => expect(view.getByText("No records found")).toBeTruthy());
  fireEvent.keyDown(view.getByRole("searchbox"), { key: "Escape" });
  expect(view.queryByRole("searchbox")).toBeNull();
  expect(document.activeElement).toBe(view.getByLabelText("Category"));
});
it("clears a selected relation using a separate native button", async () => {
  vi.mocked(api).mockResolvedValueOnce({ data: [{ id: "one", name: "First" }] }).mockResolvedValueOnce({ name: "First" });
  const view = render(<ResourceForm resource={withRelation} mode="create" />);
  fireEvent.click(view.getByLabelText("Category"));
  await waitFor(() => expect(view.getByRole("button", { name: "First" })).toBeTruthy());
  fireEvent.click(view.getByRole("button", { name: "First" }));
  const clear = view.getByRole("button", { name: "Clear Category" });
  expect(clear.closest("button")).toBe(clear);
  expect(clear.parentElement?.closest("button")).toBeNull();
  fireEvent.click(clear);
  expect(view.getByLabelText("Category").textContent).toContain("Select Category");
  expect(view.queryByRole("button", { name: "Clear Category" })).toBeNull();
});

it("revalidates only corrected fields and clears the summary after the last error", async () => {
  const view = render(<ResourceForm resource={resource} mode="create" />);
  const title = view.getByLabelText(/title/i);
  const metadata = view.getByLabelText(/metadata/i);
  fireEvent.change(metadata, { target: { value: "{" } });
  fireEvent.click(view.getByRole("button", { name: "Save changes" }));
  await waitFor(() => expect(view.getByText("Required")).toBeTruthy());
  fireEvent.change(title, { target: { value: " " } });
  expect(view.getByText("Required")).toBeTruthy();
  fireEvent.change(title, { target: { value: "Post" } });
  expect(view.queryByText("Required")).toBeNull();
  expect(title.getAttribute("aria-invalid")).toBe("false");
  expect(title.getAttribute("aria-describedby")).toBeNull();
  expect(view.getByText("Enter valid JSON.")).toBeTruthy();
  expect(view.getByRole("alert")).toBeTruthy();
  fireEvent.change(metadata, { target: { value: "{}" } });
  expect(view.queryByRole("alert")).toBeNull();
  expect(metadata.getAttribute("aria-invalid")).toBe("false");
  expect(api).not.toHaveBeenCalled();
  vi.mocked(api).mockResolvedValueOnce({ id: "1" });
  fireEvent.click(view.getByRole("button", { name: "Save changes" }));
  await waitFor(() => expect(api).toHaveBeenCalledTimes(1));
});
it("clears stale server field errors only when those fields change", async () => {
  vi.mocked(api).mockRejectedValueOnce(Object.assign(new Error("Validation failed"), { fieldErrors: { title: ["Already exists"], metadata: ["Server issue"] } }));
  const view = render(<ResourceForm resource={resource} mode="create" />);
  const title = view.getByLabelText(/title/i);
  const metadata = view.getByLabelText(/metadata/i);
  fireEvent.change(title, { target: { value: "Existing" } });
  fireEvent.change(metadata, { target: { value: "{}" } });
  fireEvent.click(view.getByRole("button", { name: "Save changes" }));
  await waitFor(() => expect(view.getByText("Already exists")).toBeTruthy());
  fireEvent.change(title, { target: { value: "Different" } });
  expect(view.queryByText("Already exists")).toBeNull();
  expect(view.getByText("Server issue")).toBeTruthy();
  fireEvent.change(metadata, { target: { value: "{" } });
  expect(view.queryByText("Server issue")).toBeNull();
  expect(view.getByText("Enter valid JSON.")).toBeTruthy();
  expect(api).toHaveBeenCalledTimes(1);
});
it("does not dismiss a generic submit error on field correction", async () => {
  vi.mocked(api).mockRejectedValueOnce(new Error("Unavailable"));
  const view = render(<ResourceForm resource={resource} mode="create" />);
  const title = view.getByLabelText(/title/i);
  fireEvent.change(title, { target: { value: "Existing" } });
  fireEvent.click(view.getByRole("button", { name: "Save changes" }));
  await waitFor(() => expect(view.getByRole("alert").textContent).toContain("Unavailable"));
  fireEvent.change(title, { target: { value: "Different" } });
  expect(view.getByRole("alert").textContent).toContain("Unavailable");
  expect(api).toHaveBeenCalledTimes(1);
});

it.each(["create", "edit"] as const)("rejects fractional cents before sending a %s form", async (mode) => {
  const prices: ResourceMeta = { ...resource, fields: { price: { type: "number", label: "Price (cents)", integer: true } } };
  const view = render(<ResourceForm resource={prices} mode={mode} recordId={mode === "edit" ? "1" : undefined}
    initialData={mode === "edit" ? { price: 100 } : undefined} />);
  const input = view.getByLabelText("Price (cents)");
  expect(input.getAttribute("step")).toBe("1");
  fireEvent.change(input, { target: { value: "12.99" } });
  fireEvent.submit(view.getByRole("button", { name: "Save changes" }).closest("form")!);
  expect(await view.findByText("Enter a safe whole number.")).toBeTruthy();
  expect(api).not.toHaveBeenCalled();
});

it("explains JSON input and displays validation from a plain 400 response", async () => {
  vi.mocked(api).mockRejectedValueOnce(Object.assign(new Error("Choose explicit permitted resource read scopes"), { status: 400 }));
  const view = render(<ResourceForm resource={resource} mode="create" />);
  expect(view.getByText(/valid JSON/i)).toBeTruthy();
  fireEvent.change(view.getByLabelText(/title/i), { target: { value: "Post" } });
  fireEvent.click(view.getByRole("button", { name: "Save changes" }));
  await waitFor(() => expect(view.getByRole("alert").textContent).toContain("Choose explicit permitted resource read scopes"));
});
