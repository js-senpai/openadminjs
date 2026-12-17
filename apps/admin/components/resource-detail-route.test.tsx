// @vitest-environment jsdom
import React from "react";
import {act,cleanup,fireEvent,render,waitFor} from "@testing-library/react";
import {afterEach,expect,it,vi} from "vitest";
import DetailPage from "../app/resources/[resource]/[id]/page";
import {ResourceAccessContext} from "./resource-access-context";
import {api,type ResourceMeta} from "../lib/api";
const params=vi.hoisted(()=>({resource:"posts",id:"one"}));
const grants=vi.hoisted(()=>({value:["posts.read"]}));
vi.mock("next/navigation",()=>({useParams:()=>params,useRouter:()=>({push:vi.fn(),refresh:vi.fn()})}));
vi.mock("./app-shell",()=>({AppShell:({children}:{children:React.ReactNode})=><ResourceAccessContext.Provider value={{grants:grants.value,loading:false}}>{children}</ResourceAccessContext.Provider>}));
vi.mock("../lib/api",()=>({api:vi.fn()}));
const meta:ResourceMeta={name:"posts",label:"Posts",permissions:{read:"posts.read",update:"posts.update",delete:"posts.delete"},fields:{title:{type:"text"},password:{type:"password"},count:{type:"number"}},actions:{archive:{permission:"posts.archive",label:"Archive"}}};
afterEach(()=>{cleanup();vi.resetAllMocks();params.id="one";params.resource="posts";grants.value=["posts.read"];});
it("renders read-only details without write controls or password values",async()=>{
 vi.mocked(api).mockResolvedValueOnce([meta]).mockResolvedValueOnce({id:"one",title:"First",password:"secret",count:4});
 const view=render(<DetailPage/>);
 await waitFor(()=>expect(view.getByText("First")).toBeTruthy());
 expect(view.queryByText("secret")).toBeNull();
 expect(view.queryByRole("link",{name:"Edit"})).toBeNull();
 expect(view.queryByRole("button",{name:"Delete"})).toBeNull();
 expect(view.queryByRole("button",{name:"Archive"})).toBeNull();
 expect(view.queryByRole("button",{name:"Edit title"})).toBeNull();
});
it("fences detail reads across route changes",async()=>{
 let release!:(value:unknown)=>void;
 vi.mocked(api).mockResolvedValueOnce([meta]).mockImplementationOnce(()=>new Promise(resolve=>{release=resolve;})).mockResolvedValueOnce([meta]).mockResolvedValueOnce({id:"two",title:"Fresh"});
 const view=render(<DetailPage/>);
 await waitFor(()=>expect(api).toHaveBeenCalledTimes(2));
 params.id="two";view.rerender(<DetailPage/>);
 await waitFor(()=>expect(view.getByText("Fresh")).toBeTruthy());
 expect(vi.mocked(api).mock.calls[1]?.[1]?.signal?.aborted).toBe(true);
 await act(async()=>{release({id:"one",title:"Stale"});});
 expect(view.queryByText("Stale")).toBeNull();
});
it("validates quick edit and makes the edit trigger keyboard accessible",async()=>{
 grants.value=["posts.read","posts.update"];
 vi.mocked(api).mockResolvedValueOnce([meta]).mockResolvedValueOnce({id:"one",title:"First",count:4});
 const view=render(<DetailPage/>);
 await waitFor(()=>expect(view.getByRole("button",{name:"Edit count"})).toBeTruthy());
 const trigger=view.getByRole("button",{name:"Edit count"});
 expect(trigger.className).not.toContain("invisible");
 fireEvent.click(trigger);
 const editor=view.getByLabelText("Edit count");
 fireEvent.change(editor,{target:{value:""}});
 fireEvent.keyDown(editor,{key:"Enter"});
 expect(view.getByRole("alert").textContent).toContain("Clearing");
 expect(api).toHaveBeenCalledTimes(2);
 fireEvent.keyDown(editor,{key:"Escape"});
 expect(document.activeElement).toBe(view.getByRole("button",{name:"Edit count"}));
});

it("releases the shared mutation lock after an action and allows the next explicit action",async()=>{
 grants.value=["posts.read","posts.archive"];
 vi.mocked(api).mockResolvedValueOnce([meta]).mockResolvedValueOnce({id:"one",title:"First"}).mockResolvedValueOnce({id:"one",title:"Archived"}).mockResolvedValueOnce({id:"one",title:"Archived again"});
 const view=render(<DetailPage/>);
 await waitFor(()=>expect(view.getByRole("button",{name:"Archive"})).toBeTruthy());
 fireEvent.click(view.getByRole("button",{name:"Archive"}));
 await waitFor(()=>expect(view.getByText("Archived")).toBeTruthy());
 fireEvent.click(view.getByRole("button",{name:"Archive"}));
 await waitFor(()=>expect(view.getByText("Archived again")).toBeTruthy());
 expect(api).toHaveBeenCalledTimes(4);
});

it("shows the configured label for a relation on a read-only detail screen", async () => {
  const related: ResourceMeta = {...meta, fields:{...meta.fields, contactId:{type:"relation",resource:"contacts",displayField:"email"}}};
  vi.mocked(api).mockResolvedValueOnce([related]).mockResolvedValueOnce({id:"one",title:"First",contactId:"contact-id"})
    .mockResolvedValueOnce([{id:"contact-id",label:"anna@example.test"}]);
  const view=render(<DetailPage/>);
  expect(await view.findByText("anna@example.test")).toBeTruthy();
  expect(view.queryByText("contact-id")).toBeNull();
});

it("offers the same-origin download only on a loaded file record", async () => {
  params.resource="files";
  grants.value=["files.read"];
  const files:ResourceMeta={name:"files",label:"Files",titleField:"filename",permissions:{read:"files.read"},fields:{filename:{type:"text"}}};
  vi.mocked(api).mockResolvedValueOnce([files]).mockResolvedValueOnce({id:"one",filename:"notes.txt"});
  const view=render(<DetailPage/>);
  expect(view.queryByRole("link",{name:"Download"})).toBeNull();
  const download=await view.findByRole("link",{name:"Download"});
  expect(download.getAttribute("href")).toBe("/api/backend/admin/resources/files/one/download");
});

it("rejects fractional cents in inline edit before making a write request", async () => {
  grants.value = ["posts.read", "posts.update"];
  const prices: ResourceMeta = { ...meta, fields: { price: { type: "number", label: "Price (cents)", integer: true } } };
  vi.mocked(api).mockResolvedValueOnce([prices]).mockResolvedValueOnce({ id: "one", price: 100 });
  const view = render(<DetailPage />);
  fireEvent.click(await view.findByRole("button", { name: "Edit Price (cents)" }));
  const input = view.getByLabelText("Edit Price (cents)");
  expect(input.getAttribute("step")).toBe("1");
  fireEvent.change(input, { target: { value: "12.99" } });
  fireEvent.keyDown(input, { key: "Enter" });
  expect(view.getByRole("alert").textContent).toBe("Enter a safe whole number.");
  expect(api).toHaveBeenCalledTimes(2);
});
