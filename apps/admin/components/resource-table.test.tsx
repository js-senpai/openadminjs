// @vitest-environment jsdom
import React from "react";
import { act, cleanup, fireEvent, render, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ResourceTable } from "./resource-table";
import { api, type ResourceMeta } from "../lib/api";
vi.mock("../lib/api", () => ({ api: vi.fn() }));
vi.mock("../lib/resource-table-prefs", () => ({ loadColumnOrder: (_: string, keys: string[]) => keys, loadDensity: () => "comfortable", saveColumnOrder: vi.fn(), saveDensity: vi.fn() }));
const resource: ResourceMeta = { name: "posts", label: "Posts", permissions: { update: "posts.update" }, fields: { title: { type: "text", required: true }, count: { type: "number" }, active: { type: "boolean" }, hidden: { type: "text", sensitive: true }, restricted: { type: "text", edit: false } } };
const rows = [{ id: "row1", title: "Original", count: 4, active: false, hidden: "private", restricted: "Read only" }];
afterEach(() => { cleanup(); localStorage.clear(); vi.resetAllMocks(); });
it("localizes record search and pagination in Russian", () => {
  localStorage.setItem("openadminjs.locale", "ru");
  const view = render(<ResourceTable resource={{ ...resource, label: "Записи" }} rows={[]} pagination={{ page: 1, limit: 20, total: 0, pages: 1 }} />);
  expect(view.getByRole("searchbox", { name: "Поиск записей" })).toBeTruthy();
  expect(view.getByText("0–0 из 0 записей · Страница 1 из 1")).toBeTruthy();
});
it("localizes table actions and density controls in Russian", () => {
  localStorage.setItem("openadminjs.locale", "ru");
  const view = render(<ResourceTable resource={{ ...resource, label: "Записи" }} rows={rows} />);
  expect(view.getByText("Действия")).toBeTruthy();
  expect(view.getByRole("button", { name: "Удобный" })).toBeTruthy();
  expect(view.getByTitle("Переключить на компактный вид")).toBeTruthy();
});

it("localizes refresh controls and blocked-list guidance in Russian", () => {
  localStorage.setItem("openadminjs.locale", "ru");
  const orderedResource: ResourceMeta = { ...resource, label: "Записи", permissions: { update: "posts.update" }, fields: { ...resource.fields, order: { type: "number" } } };
  const orderedRows = [{ id: "row1", order: 0, ...rows[0] }, { id: "row2", order: 1, title: "Second" }];
  const view = render(<ResourceTable resource={orderedResource} rows={orderedRows} sort={{ field: "order", dir: "asc" }} pagination={{ page: 1, limit: 20, total: 2, pages: 1 }} onRefresh={() => {}} />);
  expect(view.getByRole("button", { name: "Обновить записи" })).toBeTruthy();
  vi.mocked(api).mockRejectedValue(new Error("network failure"));
  fireEvent.click(view.getByRole("button", { name: "Move row1 down" }));
  return waitFor(() => expect(view.getByText("Обновите список перед выполнением следующего действия.")).toBeTruthy());
});
const open = (view: ReturnType<typeof render>, name = "title") => fireEvent.click(view.getByRole("button", { name: "Edit " + name + " for row1" }));
it("requires explicit save, prevents duplicate requests and skips unchanged writes", async () => {
  let finish!: (value: unknown) => void;
  vi.mocked(api).mockImplementation(() => new Promise(resolve => { finish = resolve; }));
  const refresh = vi.fn();
  const view = render(<ResourceTable resource={resource} rows={rows} onRefresh={refresh} />);
  open(view);
  fireEvent.keyDown(view.getByLabelText("Edit title"), { key: "Enter" });
  expect(api).not.toHaveBeenCalled();
  open(view);
  const editor = view.getByLabelText("Edit title");
  fireEvent.change(editor, { target: { value: "Updated" } });
  fireEvent.blur(editor);
  expect(api).not.toHaveBeenCalled();
  fireEvent.keyDown(editor, { key: "Enter" });
  fireEvent.keyDown(editor, { key: "Enter" });
  expect(api).toHaveBeenCalledTimes(1);
  expect(api).toHaveBeenCalledWith("/admin/resources/posts/row1", { method: "PATCH", body: JSON.stringify({ title: "Updated" }) });
  await act(async () => { finish({}); });
  expect(refresh).toHaveBeenCalledTimes(1);
});
it("rejects empty numeric input, keeps draft and cancels with Escape", () => {
  const view = render(<ResourceTable resource={resource} rows={rows} />);
  open(view, "count");
  const editor = view.getByLabelText("Edit count");
  fireEvent.change(editor, { target: { value: "" } });
  fireEvent.keyDown(editor, { key: "Enter" });
  expect(view.getByRole("alert").textContent).toContain("Clearing");
  expect(api).not.toHaveBeenCalled();
  fireEvent.keyDown(editor, { key: "Escape" });
  expect(view.queryByLabelText("Edit count")).toBeNull();
  expect(document.activeElement).toBe(view.getByRole("button", { name: "Edit count for row1" }));
});
it("keeps failed edit for explicit review and does not expose sensitive fields", async () => {
  vi.mocked(api).mockRejectedValue(new Error("Update failed"));
  const view = render(<ResourceTable resource={resource} rows={rows} />);
  expect(view.queryByText("private")).toBeNull();
  expect(view.queryByRole("button", { name: "Edit restricted for row1" })).toBeNull();
  open(view);
  fireEvent.change(view.getByLabelText("Edit title"), { target: { value: "Draft" } });
  fireEvent.keyDown(view.getByLabelText("Edit title"), { key: "Enter" });
  await waitFor(() => expect(view.getByRole("alert").textContent).toContain("Update failed"));
  expect((view.getByLabelText("Edit title") as HTMLInputElement).value).toBe("Draft");
  expect(api).toHaveBeenCalledTimes(1);
});
it("discards an edit when rows change and does not show empty success on failed list", () => {
  const refresh = vi.fn();
  const view = render(<ResourceTable resource={resource} rows={rows} onRefresh={refresh} />);
  open(view);
  view.rerender(<ResourceTable resource={resource} rows={[]} error="Read failed" onRefresh={refresh} />);
  expect(view.queryByLabelText("Edit title")).toBeNull();
  expect(view.queryByText("No records found")).toBeNull();
  fireEvent.click(view.getByRole("button", { name: "Retry" }));
  expect(refresh).toHaveBeenCalledTimes(1);
});

it("blocks competing mutation and navigation controls during an inline save", async () => {
  let finish!: (value: unknown) => void;
  vi.mocked(api).mockImplementation(() => new Promise(resolve => { finish = resolve; }));
  const view = render(<ResourceTable resource={{...resource, permissions: {update:"posts.update",delete:"posts.delete"}}} rows={rows} pagination={{page:1,limit:20,total:40,pages:2}} onPageChange={vi.fn()} />);
  open(view);
  fireEvent.change(view.getByLabelText("Edit title"), { target: { value: "Updated" } });
  fireEvent.click(view.getByRole("button", {name:"Save"}));
  for (const control of [view.getByRole("searchbox"), view.getByRole("button", {name:"Next page"}), view.getByLabelText("Select all on this page"), view.getByRole("button",{name:"Edit count for row1"})]) {
    expect((control as HTMLButtonElement | HTMLInputElement).disabled).toBe(true);
  }
  await act(async () => { finish({}); });
  expect(api).toHaveBeenCalledTimes(1);
});

it("exposes page size and range for an empty result", () => {
  const change = vi.fn();
  const view = render(<ResourceTable resource={resource} rows={[]} pagination={{page:1,limit:20,total:0,pages:1}} pageSize={20} onPageSizeChange={change}/>);
  expect(view.getByText("0–0 of 0 records · Page 1 of 1")).toBeTruthy();
  expect((view.getByRole("button",{name:"Next page"}) as HTMLButtonElement).disabled).toBe(true);
  fireEvent.change(view.getByLabelText("Rows per page"),{target:{value:"50"}});
  expect(change).toHaveBeenCalledWith(50);
});
it("does not offer row reorder on a filtered or noncanonical sort", () => {
  const sortable: ResourceMeta = {...resource,fields:{...resource.fields, order:{type:"number",sortable:true,filterable:true}}};
  const ordered = [{...rows[0], order: 0}, {id:"row2",order:1}];
  const pagination={page:1,limit:20,total:2,pages:1};
  const view = render(<ResourceTable resource={sortable} rows={ordered} pagination={pagination} sort={{field:"order",dir:"asc"}} />);
  expect(view.getAllByTitle("Drag to reorder")).toHaveLength(2);
  view.rerender(<ResourceTable resource={sortable} rows={ordered} pagination={pagination} sort={{field:"order",dir:"asc"}} filters={[{field:"order",op:"gte",value:"0"}]} />);
  expect(view.queryByTitle("Drag to reorder")).toBeNull();
  view.rerender(<ResourceTable resource={sortable} rows={ordered} pagination={pagination} sort={{field:"order",dir:"desc"}} />);
  expect(view.queryByTitle("Drag to reorder")).toBeNull();
});

const bulkResource: ResourceMeta = {...resource, permissions:{update:"posts.update",delete:"posts.delete"},actions:{archive:{label:"Archive",permission:"posts.archive",variant:"destructive"}}};
const bulkRows=[{id:"a",title:"A"},{id:"b",title:"B"}];
it("selects only current valid rows, marks partial selection and asks before destructive action", async()=>{
  const confirm=vi.spyOn(window,"confirm").mockReturnValue(false);
  const view=render(<ResourceTable resource={bulkResource} rows={[...bulkRows,{title:"Missing id"}]} />);
  fireEvent.click(view.getByLabelText("Select row a"));
  expect((view.getByLabelText("Select all on this page") as HTMLInputElement).indeterminate).toBe(true);
  fireEvent.click(view.getByRole("button",{name:"Archive"}));
  expect(confirm).toHaveBeenCalledTimes(1);
  expect(api).not.toHaveBeenCalled();
  fireEvent.click(view.getByLabelText("Select all on this page"));
  expect(view.getByText("2 selected")).toBeTruthy();
  expect(view.queryByLabelText("Select row 2")).toBeNull();
  fireEvent.click(view.getByRole("button",{name:"Clear selection"}));
  expect(view.queryByText("2 selected")).toBeNull();
  confirm.mockRestore();
});
it("reports all failed ids and never retries a partially successful bulk action",async()=>{
  vi.spyOn(window,"confirm").mockReturnValue(true);
  vi.mocked(api).mockResolvedValue({ok:1,failures:[{id:"a",message:"Denied"},{id:"b",message:"Conflict"}]});
  const refresh=vi.fn();
  const view=render(<ResourceTable resource={bulkResource} rows={[...bulkRows,{id:"c",title:"C"}]} onRefresh={refresh}/>);
  fireEvent.click(view.getByLabelText("Select all on this page"));
  fireEvent.click(view.getByRole("button",{name:"Delete"}));
  await waitFor(()=>expect(view.getByText("1 succeeded, 2 failed")).toBeTruthy());
  expect(view.getByText("a: Denied")).toBeTruthy();
  expect(view.getByText("b: Conflict")).toBeTruthy();
  expect(view.queryByText("3 selected")).toBeNull();
  expect(api).toHaveBeenCalledTimes(1);
  expect(refresh).toHaveBeenCalledTimes(1);
  vi.restoreAllMocks();
});
it("clears selection and requires a fresh snapshot after an ambiguous bulk response",async()=>{
  vi.spyOn(window,"confirm").mockReturnValue(true);
  vi.mocked(api).mockRejectedValue(new Error("Connection lost"));
  const refresh=vi.fn();
  const view=render(<ResourceTable resource={bulkResource} rows={bulkRows} onRefresh={refresh}/>);
  fireEvent.click(view.getByLabelText("Select all on this page"));
  fireEvent.click(view.getByRole("button",{name:"Delete"}));
  await waitFor(()=>expect(view.getByRole("alert").textContent).toContain("outcome is unknown"));
  expect((view.getByLabelText("Select all on this page") as HTMLInputElement).disabled).toBe(true);
  expect(api).toHaveBeenCalledTimes(1);
  expect(refresh).toHaveBeenCalledTimes(1);
  view.rerender(<ResourceTable resource={bulkResource} rows={[...bulkRows]} onRefresh={refresh}/>);
  expect((view.getByLabelText("Select all on this page") as HTMLInputElement).disabled).toBe(false);
  vi.restoreAllMocks();
});
it("uses the same bounded reorder payload for keyboard buttons and drag",async()=>{
  const ordered=[{id:"a",title:"A",order:20},{id:"b",title:"B",order:21}];
  const sortable:ResourceMeta={...resource,fields:{...resource.fields,order:{type:"number",sortable:true}}};
  const refresh=vi.fn();
  vi.mocked(api).mockResolvedValue({ok:true});
  const view=render(<ResourceTable resource={sortable} rows={ordered} sort={{field:"order",dir:"asc"}} pagination={{page:2,limit:20,total:22,pages:2}} onRefresh={refresh}/>);
  fireEvent.click(view.getByRole("button",{name:"Move b up"}));
  await waitFor(()=>expect(refresh).toHaveBeenCalledTimes(1));
  expect(api).toHaveBeenCalledWith("/admin/resources/posts/reorder",{method:"POST",body:JSON.stringify({ids:["b","a"],baseIndex:20})});
  expect(api).toHaveBeenCalledTimes(1);
  view.rerender(<ResourceTable resource={sortable} rows={[...ordered]} sort={{field:"order",dir:"asc"}} pagination={{page:2,limit:20,total:22,pages:2}} onRefresh={refresh}/>);
  const handles=view.getAllByTitle("Drag to reorder");
  fireEvent.dragStart(handles[1]!);
  fireEvent.drop(handles[0]!.closest("tr")!);
  await waitFor(()=>expect(api).toHaveBeenCalledTimes(2));
  expect(vi.mocked(api).mock.calls[1]?.[1]?.body).toBe(JSON.stringify({ids:["b","a"],baseIndex:20}));
});

it("does not turn malformed bulk counts into success", async()=>{
  vi.spyOn(window,"confirm").mockReturnValue(true);
  vi.mocked(api).mockResolvedValue({ok:2,failures:[{id:"a",message:"Conflict"}]});
  const refresh=vi.fn();
  const view=render(<ResourceTable resource={bulkResource} rows={bulkRows} onRefresh={refresh}/>);
  fireEvent.click(view.getByLabelText("Select all on this page"));
  fireEvent.click(view.getByRole("button",{name:"Delete"}));
  await waitFor(()=>expect(view.getByRole("alert").textContent).toContain("outcome is unknown"));
  expect(view.queryByText("2 succeeded, 1 failed")).toBeNull();
  expect(api).toHaveBeenCalledTimes(1);
  expect(refresh).toHaveBeenCalledTimes(1);
  vi.restoreAllMocks();
});
it("discards drag state when the page snapshot changes",()=>{
  const ordered=[{id:"a",title:"A",order:0},{id:"b",title:"B",order:1}];
  const sortable:ResourceMeta={...resource,fields:{...resource.fields,order:{type:"number",sortable:true}}};
  const pagination={page:1,limit:20,total:2,pages:1};
  const view=render(<ResourceTable resource={sortable} rows={ordered} sort={{field:"order",dir:"asc"}} pagination={pagination}/>);
  fireEvent.dragStart(view.getAllByTitle("Drag to reorder")[1]!);
  view.rerender(<ResourceTable resource={sortable} rows={[...ordered]} sort={{field:"order",dir:"asc"}} pagination={pagination}/>);
  fireEvent.drop(view.getAllByTitle("Drag to reorder")[0]!.closest("tr")!);
  expect(api).not.toHaveBeenCalled();
});

it("provides a named scroll region and native sort buttons",()=>{
 const onSortChange=vi.fn();
 const sortable:ResourceMeta={...resource,fields:{...resource.fields,title:{type:"text",sortable:true}}};
 const view=render(<ResourceTable resource={sortable} rows={rows} onSortChange={onSortChange}/>);
 expect(view.getByRole("region",{name:"Posts"}).getAttribute("tabindex")).toBe("0");
 fireEvent.click(view.getByRole("button",{name:"Sort by title"}));
 expect(onSortChange).toHaveBeenCalledWith({field:"title",dir:"asc"});
});

it("prioritizes post title and status on phones without dropping desktop fields", () => {
  const posts: ResourceMeta = {...resource, fields: {
    title: { type: "text", label: "Title", sortable: true },
    slug: { type: "slug", label: "Slug" },
    status: { type: "select", label: "Status", sortable: true, options: ["draft", "published"] },
    createdAt: { type: "datetime", label: "Created at" }
  }};
  const onSortChange = vi.fn();
  const view = render(<ResourceTable resource={posts} rows={[{id:"post1",title:"Post title",slug:"long-public-slug",status:"published"}]} onSortChange={onSortChange} />);
  const slugHeader = view.getByRole("columnheader", {name:"Slug"});
  const slugCell = view.getByText("long-public-slug").closest("td");
  expect(slugHeader.classList.contains("sm:table-cell")).toBe(true);
  expect(slugCell?.classList.contains("hidden")).toBe(true);
  expect(view.getByRole("button", {name:"Sort by Status"}).closest("th")?.classList.contains("hidden")).toBe(false);
  expect(view.getByText("published").closest("td")?.classList.contains("hidden")).toBe(false);
  fireEvent.click(view.getByRole("button", {name:"Sort by Status"}));
  expect(onSortChange).toHaveBeenCalledWith({field:"status",dir:"asc"});
  fireEvent.click(view.getByRole("button", {name:"Edit status for post1"}));
  expect(view.getByLabelText("Edit status")).toBeTruthy();
  expect(view.getByRole("link", {name:"Open"}).getAttribute("href")).toBe("/resources/posts/post1");
});

it("replaces repeated relation IDs with authorized labels in one request", async () => {
  vi.mocked(api).mockResolvedValue([{ id: "company-1", label: "Boreal Freight" }]);
  const related: ResourceMeta = { ...resource, name: "deals", fields: { title: {type:"text"}, companyId: {type:"relation", resource:"companies", displayField:"name"}, hiddenId:{type:"relation",resource:"private",sensitive:true} } };
  const view = render(<ResourceTable resource={related} rows={[
    {id:"one",title:"Pilot",companyId:"company-1",hiddenId:"secret"},
    {id:"two",title:"Renewal",companyId:"company-1"},
    {id:"three",title:"Private",companyId:"restricted-id"},
  ]} />);
  await waitFor(() => expect(view.getAllByText("Boreal Freight")).toHaveLength(2));
  expect(view.queryByText("company-1")).toBeNull();
  expect(view.queryByText("restricted-id")).toBeNull();
  expect(api).toHaveBeenCalledTimes(1);
  expect(api).toHaveBeenCalledWith("/admin/resources/companies/relation-labels", expect.objectContaining({
    method:"POST", body:JSON.stringify({field:"name",ids:["company-1","restricted-id"]})
  }));
});

it("ignores an old relation lookup after navigating to a different page of records", async () => {
  let finish!: (value: unknown) => void;
  vi.mocked(api).mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }))
    .mockResolvedValueOnce([{ id: "new-id", label: "New company" }]);
  const related: ResourceMeta = {...resource,name:"deals",fields:{companyId:{type:"relation",resource:"companies",displayField:"name"}}};
  const view = render(<ResourceTable resource={related} rows={[{id:"one",companyId:"old-id"}]} />);
  await waitFor(() => expect(api).toHaveBeenCalledTimes(1));
  const signal = vi.mocked(api).mock.calls[0]?.[1]?.signal;
  view.rerender(<ResourceTable resource={related} rows={[{id:"two",companyId:"new-id"}]} />);
  expect(await view.findByText("New company")).toBeTruthy();
  expect(signal?.aborted).toBe(true);
  await act(async () => { finish([{ id:"old-id",label:"Old company" }]); });
  expect(view.getByText("New company")).toBeTruthy();
  expect(view.queryByText("Old company")).toBeNull();
});
