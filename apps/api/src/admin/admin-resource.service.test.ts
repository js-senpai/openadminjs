import { BadRequestException, ForbiddenException, NotFoundException } from "@nestjs/common";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("../common/prisma.service.js", () => ({
  PrismaService: class PrismaService {}
}));

import { AdminResourceService } from "./admin-resource.service";
import { AdminController } from "./admin.controller";
import { AdminResourcesResolver } from "../graphql/admin-resources.resolver";
import type { PrismaService } from "../common/prisma.service";
import { LocalStorage } from "@openadminjs/storage";
import { pluginRuntime } from "../plugins/plugin-runtime";
import { registerResourceHooks, unregisterResourceHooksBySource } from "../resources/resource-hooks.registry";
afterEach(() => vi.unstubAllEnvs());

function prismaMock(overrides: Record<string, unknown> = {}): PrismaService {
  const auditCreate = vi.fn().mockResolvedValue({});
  const base = {
    auditLog: { create: auditCreate },
    $transaction: vi.fn().mockImplementation(async (fn: (tx: unknown) => Promise<unknown>) => {
      const txProxy = new Proxy(
        { auditLog: { create: auditCreate }, ...overrides },
        { get: (target, key) => (target as Record<string | symbol, unknown>)[key] ?? (overrides as Record<string | symbol, unknown>)[key] }
      );
      return fn(txProxy);
    }),
    ...overrides
  };
  return base as unknown as PrismaService;
}

describe("AdminResourceService", () => {
  it("listResources returns only resources the user may read", () => {
    const service = new AdminResourceService(prismaMock());
    const rows = service.listResources({ id: "1", permissions: ["posts.read"] });
    expect(rows.some((r) => r.name === "posts")).toBe(true);
    expect(rows.some((r) => r.name === "users")).toBe(false);
  });

  it("listResources resolves localized labels when locale is passed", () => {
    const service = new AdminResourceService(prismaMock());
    const rows = service.listResources({ id: "1", permissions: ["posts.read"] }, "ru");
    const posts = rows.find((r) => r.name === "posts");
    expect(posts?.label).toBe("Записи");
  });

  it("lists records with pagination metadata", async () => {
    const findMany = vi.fn().mockResolvedValue([{ id: "a1", title: "Hello", status: "draft" }]);
    const count = vi.fn().mockResolvedValue(1);
    const prisma = prismaMock({
      post: { findMany, count, findUnique: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn() }
    });
    const service = new AdminResourceService(prisma);
    const result = await service.list("posts", { page: "1", limit: "10" }, { id: "1", permissions: ["posts.read"] });

    expect(result.meta).toEqual({ page: 1, limit: 10, total: 1, pages: 1 });
    expect(result.data).toHaveLength(1);
    expect(findMany).toHaveBeenCalled();
  });

  it("never returns undeclared secrets", async () => {
    const service = new AdminResourceService(prismaMock({ user: { findUnique: vi.fn().mockResolvedValue({ id: "u1", email: "admin@example.test", passwordHash: "secret", refreshTokenHash: "secret" }) } }));
    const record = await service.get("users", "u1", { id: "admin", permissions: ["users.read"] });
    expect(record).toEqual({ id: "u1", email: "admin@example.test" });
  });

  it("rejects invalid pagination before querying Prisma", async () => {
    const findMany = vi.fn();
    const service = new AdminResourceService(prismaMock({ post: { findMany } }));
    await expect(service.list("posts", { page: "abc" }, { id: "1", permissions: ["posts.read"] })).rejects.toBeInstanceOf(BadRequestException);
    expect(findMany).not.toHaveBeenCalled();
  });

  it("rejects custom upload paths before performing I/O", async () => {
    const service = new AdminResourceService(prismaMock());
    await expect(service.uploadFile({ filename: "test.txt", mimeType: "text/plain", contentBase64: "dGVzdA==", targetPath: ".env" }, { id: "1", permissions: ["files.create"] })).rejects.toBeInstanceOf(BadRequestException);
  });

  it("throws when resource is missing", async () => {
    const service = new AdminResourceService(prismaMock());
    await expect(service.list("unknown-resource", {}, { id: "1", permissions: ["*"] })).rejects.toBeInstanceOf(NotFoundException);
  });

  it("throws when user lacks read permission", async () => {
    const prisma = prismaMock({
      post: {
        findMany: vi.fn(),
        count: vi.fn(),
        findUnique: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn()
      }
    });
    const service = new AdminResourceService(prisma);
    await expect(service.list("posts", {}, { id: "1", permissions: [] })).rejects.toBeInstanceOf(ForbiddenException);
  });

  it("creates post and writes audit log", async () => {
    const create = vi.fn().mockResolvedValue({ id: "p1", title: "Hello", status: "draft" });
    const prisma = prismaMock({
      post: { findMany: vi.fn(), count: vi.fn(), findUnique: vi.fn(), create, update: vi.fn(), delete: vi.fn() }
    });
    const service = new AdminResourceService(prisma);
    const result = await service.create("posts", { title: "Hello", status: "draft" }, { id: "u1", permissions: ["posts.create"] });

    expect(create).toHaveBeenCalled();
    expect((result as { id: string }).id).toBe("p1");
  });

  it("updates post and enforces not found", async () => {
    const findUnique = vi.fn().mockResolvedValue(null);
    const prisma = prismaMock({
      post: { findMany: vi.fn(), count: vi.fn(), findUnique, create: vi.fn(), update: vi.fn(), delete: vi.fn() }
    });
    const service = new AdminResourceService(prisma);

    await expect(service.update("posts", "missing", { title: "x" }, { id: "u1", permissions: ["posts.update"] })).rejects.toBeInstanceOf(
      NotFoundException
    );
  });

  it("deletes post when permission exists", async () => {
    const deleteFn = vi.fn().mockResolvedValue({ id: "p1" });
    const prisma = prismaMock({
      post: {
        findMany: vi.fn(),
        count: vi.fn(),
        findUnique: vi.fn().mockResolvedValue({ id: "p1", title: "Draft" }),
        create: vi.fn(),
        update: vi.fn(),
        delete: deleteFn
      }
    });
    const service = new AdminResourceService(prisma);
    const result = await service.delete("posts", "p1", { id: "u1", permissions: ["posts.delete"] });

    expect(deleteFn).toHaveBeenCalledWith({ where: { id: "p1" } });
    expect(result).toEqual({ ok: true });
  });
});

describe("redacted JSON update safety",()=>{
  it("rejects replacement of hidden JSON and does not write or audit it",async()=>{
    const current={id:"s1",key:"public.example",group:"test",type:"json",value:{name:"visible",apiKey:"fixture"}};
    const update=vi.fn();
    const prisma=prismaMock({setting:{findUnique:vi.fn().mockResolvedValue(current),update}});
    const service=new AdminResourceService(prisma);
    await expect(service.update("settings","s1",{value:{name:"visible"}},{id:"u1",permissions:["settings.read","settings.update"]})).rejects.toMatchObject({response:{code:"JSON_REDACTED_WRITE_DENIED"}});
    expect(update).not.toHaveBeenCalled();
    expect(prisma.auditLog.create).not.toHaveBeenCalled();
  });
  it("allows a non-JSON patch without replacing hidden values",async()=>{
    const current={id:"s1",key:"public.example",group:"test",type:"json",value:{name:"visible",apiKey:"fixture"}};
    const update=vi.fn().mockResolvedValue({...current,group:"new"});
    const service=new AdminResourceService(prismaMock({setting:{findUnique:vi.fn().mockResolvedValue(current),update}}));
    await service.update("settings","s1",{group:"new"},{id:"u1",permissions:["settings.read","settings.update"]});
    expect(update).toHaveBeenCalledWith(expect.objectContaining({data:{group:"new"}}));
  });
});

describe("query bounds before database calls",()=>{
  it("rejects excessive offsets and non-decimal pagination input",async()=>{
    const findMany=vi.fn(),count=vi.fn();
    const service=new AdminResourceService(prismaMock({post:{findMany,count}}));
    for(const query of [{page:"0x10"},{page:["1","2"]},{page:true},{page:"1000002",limit:"1"},{limit:"1e2"},{sort:["title:asc","title:desc"]},{search:"x".repeat(257)}])await expect(service.list("posts",query,{id:"u1",permissions:["posts.read"]})).rejects.toBeInstanceOf(BadRequestException);
    expect(findMany).not.toHaveBeenCalled();expect(count).not.toHaveBeenCalled();
  });
  it("shares global search validation and never queries on invalid input",async()=>{
    const findMany=vi.fn();
    const service=new AdminResourceService(prismaMock({post:{findMany}}));
    const user={id:"u1",permissions:["posts.read"]};
    await expect(service.globalSearch(["a","b"] as never,user)).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.globalSearch("x".repeat(257),user)).rejects.toBeInstanceOf(BadRequestException);
    expect(findMany).not.toHaveBeenCalled();
  });
});

describe("private upload media lifecycle", () => {
  const input = { filename: "notes.txt", mimeType: "text/plain", contentBase64: "aGk=" };
  const user = { id: "u1", permissions: ["files.create", "files.read"] };
  const source = "test.upload";
  afterEach(() => { pluginRuntime.removeBySource(source); unregisterResourceHooksBySource(source); vi.restoreAllMocks(); });

  it("rejects invalid transformed content before storage", async () => {
    const put = vi.spyOn(LocalStorage.prototype, "put");
    pluginRuntime.register(source, { media: { transform: () => ({ contentBase64: "aGk=!" }) } });
    await expect(new AdminResourceService(prismaMock()).uploadFile(input, user)).rejects.toBeInstanceOf(BadRequestException);
    expect(put).not.toHaveBeenCalled();
  });

  it("honors changed metadata, exact size, and successful commit despite afterStore failure", async () => {
    const put = vi.spyOn(LocalStorage.prototype, "put").mockImplementation(async (bytes, meta) => ({...meta, path: "uploads/"+"a".repeat(48), size: bytes.length}));
    const remove = vi.spyOn(LocalStorage.prototype, "delete").mockResolvedValue();
    const create = vi.fn().mockImplementation(async ({data}) => ({id:"f1",...data}));
    const before = vi.fn(), later = vi.fn();
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    pluginRuntime.register(source, { media: { transform: () => ({filename:"report.pdf",mimeType:"application/pdf",contentBase64:Buffer.from("%PDF-1.7").toString("base64")}), afterStore: () => { throw new Error("fixture"); } } });
    pluginRuntime.register(source, { media: { beforeStore: before, afterStore: later } });
    const result = await new AdminResourceService(prismaMock({fileAsset:{create}})).uploadFile(input,user);
    expect(result.id).toBe("f1");
    expect(before).toHaveBeenCalledWith(expect.objectContaining({filename:"report.pdf",mimeType:"application/pdf",size:8}));
    expect(put).toHaveBeenCalledWith(Buffer.from("%PDF-1.7"),expect.objectContaining({filename:"report.pdf",mimeType:"application/pdf",size:8}));
    expect(later).toHaveBeenCalledWith(expect.objectContaining({fileId:"f1",size:8}));
    expect(remove).not.toHaveBeenCalled();
  });

  it("rejects resource hook changes to the stored file key and cleans up", async () => {
    const key = "uploads/" + "a".repeat(48);
    vi.spyOn(LocalStorage.prototype, "put").mockResolvedValue({filename:input.filename,mimeType:input.mimeType,path:key,size:2});
    const remove = vi.spyOn(LocalStorage.prototype, "delete").mockResolvedValue();
    const create = vi.fn();
    registerResourceHooks("files", { beforeCreate: ctx => { ctx.data.path = "uploads/" + "b".repeat(48); } }, { source });
    await expect(new AdminResourceService(prismaMock({fileAsset:{create,findFirst:vi.fn().mockResolvedValue(null)}})).uploadFile(input,user)).rejects.toBeInstanceOf(BadRequestException);
    expect(create).not.toHaveBeenCalled();
    expect(remove).toHaveBeenCalledWith(key);
  });

  it("retains bytes when validation fails but a reference exists or cannot be checked", async () => {
    const key = "uploads/" + "a".repeat(48);
    vi.spyOn(LocalStorage.prototype, "put").mockResolvedValue({filename:input.filename,mimeType:input.mimeType,path:key,size:2});
    const remove = vi.spyOn(LocalStorage.prototype, "delete").mockResolvedValue();
    const create = vi.fn();
    registerResourceHooks("files", { beforeCreate: ctx => { ctx.data.path = "uploads/" + "b".repeat(48); } }, { source });
    const findFirst = vi.fn().mockResolvedValueOnce({id:"existing"}).mockRejectedValueOnce(new Error("fixture lookup failure"));
    const service = new AdminResourceService(prismaMock({fileAsset:{create,findFirst}}));
    for (let attempt=0;attempt<2;attempt++) {
      await expect(service.uploadFile(input,user)).rejects.toBeInstanceOf(BadRequestException);
    }
    expect(create).not.toHaveBeenCalled();
    expect(findFirst).toHaveBeenCalledTimes(2);
    expect(remove).not.toHaveBeenCalled();
  });

  it("retains stored bytes if metadata creation has an uncertain outcome", async () => {
    const key = "uploads/" + "a".repeat(48);
    vi.spyOn(LocalStorage.prototype, "put").mockResolvedValue({filename:input.filename,mimeType:input.mimeType,path:key,size:2});
    const remove = vi.spyOn(LocalStorage.prototype, "delete").mockResolvedValue();
    const create = vi.fn().mockRejectedValue(new Error("database failed"));
    await expect(new AdminResourceService(prismaMock({fileAsset:{create}})).uploadFile(input,user)).rejects.toThrow("database failed");
    expect(remove).not.toHaveBeenCalled();
  });
});

it("sets notification ownership from the authenticated administrator and rejects supplied owners", async () => {
  const create = vi.fn().mockImplementation(async ({ data }) => ({ id: "n1", ...data }));
  const service = new AdminResourceService(prismaMock({ notification: { create } }));
  const user = { id: "admin-1", permissions: ["notifications.create", "notifications.read"] };
  await service.create("notifications", { title: "Notice", body: "Hello" }, user);
  expect(create).toHaveBeenCalledWith({ data: { title: "Notice", body: "Hello", userId: "admin-1" } });
  await expect(service.create("notifications", { title: "Notice", userId: "other" }, user)).rejects.toBeInstanceOf(BadRequestException);
});

it("returns a public URL only to file readers for explicitly published image files", async () => {
  vi.stubEnv("PUBLIC_API_ORIGIN", "https://api.example.test");
  const findUnique = vi.fn().mockResolvedValue({ id: "f1", isPublic: true, mimeType: "image/png" });
  const service = new AdminResourceService(prismaMock({ fileAsset: { findUnique } }));
  expect(await service.getPublicFileUrl("f1", { id: "admin", permissions: ["files.read"] })).toEqual({ url: "https://api.example.test/store/files/f1" });
  findUnique.mockResolvedValue({ id: "f1", isPublic: false, mimeType: "image/png" });
  await expect(service.getPublicFileUrl("f1", { id: "admin", permissions: ["files.read"] })).rejects.toBeInstanceOf(NotFoundException);
  vi.unstubAllEnvs();
});

it("requires the publication permission and rejects publishing non-image assets", async () => {
  const before = { id: "f1", mimeType: "application/pdf", isPublic: false };
  const update = vi.fn();
  const service = new AdminResourceService(prismaMock({ fileAsset: { findUnique: vi.fn().mockResolvedValue(before), update } }));
  await expect(service.update("files", "f1", { isPublic: true }, { id: "admin", permissions: ["files.read"] })).rejects.toBeInstanceOf(ForbiddenException);
  vi.stubEnv("PUBLIC_API_ORIGIN", "https://api.example.test");
  await expect(service.update("files", "f1", { isPublic: true }, { id: "admin", permissions: ["files.update"] })).rejects.toBeInstanceOf(BadRequestException);
  expect(update).not.toHaveBeenCalled();
  vi.unstubAllEnvs();
});

describe("personal API token issuance scope policy",()=>{
  it("rejects blocked and unknown scopes before writing even for wildcard admin",async()=>{
    const create=vi.fn();
    const service=new AdminResourceService(prismaMock({apiToken:{create}}));
    for(const scopes of [["jobs.read"],["settings.read"],["unknown.read"],["*"],["posts.update"]]){
      await expect(service.create("api-tokens",{name:"fixture",scopes},{id:"u1",permissions:["*"]})).rejects.toBeInstanceOf(BadRequestException);
    }
    expect(create).not.toHaveBeenCalled();
  });
  it("cannot mint a resource read permission the issuer lacks",async()=>{
    const create=vi.fn();
    const service=new AdminResourceService(prismaMock({apiToken:{create}}));
    await expect(service.create("api-tokens",{name:"fixture",scopes:["posts.read"]},{id:"u1",permissions:["api-tokens.create"]})).rejects.toBeInstanceOf(BadRequestException);
    expect(create).not.toHaveBeenCalled();
  });
  it("stores only explicit deduplicated permitted read scopes",async()=>{
    const create=vi.fn().mockResolvedValue({id:"key1",name:"fixture",scopes:["posts.read"],userId:"u1"});
    const service=new AdminResourceService(prismaMock({apiToken:{create}}));
    await service.create("api-tokens",{name:"fixture",scopes:["posts.read","posts.read"]},{id:"u1",permissions:["api-tokens.create","posts.read"]});
    expect(create).toHaveBeenCalledWith({data:expect.objectContaining({name:"fixture",scopes:["posts.read"],userId:"u1"})});
  });
});

it("exposes useful actor and record identifiers in read-only audit metadata",()=>{
 const service=new AdminResourceService(prismaMock());
 const audit=service.listResources({id:"u1",permissions:["audit-logs.read"]}).find(resource=>resource.name==="audit-logs");
 expect(audit?.permissions).toEqual({read:"audit-logs.read"});
 expect(audit?.fields.userId).toMatchObject({type:"text",searchable:true,filterable:true});
 expect(audit?.fields.resourceId).toMatchObject({type:"text",searchable:true,filterable:true});
 expect(audit?.fields.before).toBeUndefined();expect(audit?.fields.after).toBeUndefined();
 expect(audit?.fields.ipAddress).toBeUndefined();expect(audit?.fields.userAgent).toBeUndefined();
});

it("enforces notification owner scope unless the all-notifications grant is explicit",async()=>{
 const findMany=vi.fn().mockResolvedValue([]),count=vi.fn().mockResolvedValue(0);
 const own=new AdminResourceService(prismaMock({notification:{findMany,count}}));
 await own.list("notifications",{}, {id:"owner-1",permissions:["notifications.read"]});
 expect(findMany.mock.calls[0]?.[0]).toMatchObject({where:{userId:"owner-1"}});
 const allFindMany=vi.fn().mockResolvedValue([]),allCount=vi.fn().mockResolvedValue(0);
 const all=new AdminResourceService(prismaMock({notification:{findMany:allFindMany,count:allCount}}));
 await all.list("notifications",{}, {id:"admin-1",permissions:["notifications.read","notifications.read.all"]});
 const allWhere=allFindMany.mock.calls[0]?.[0]?.where as Record<string,unknown>|undefined;
 expect(allWhere?.userId).toBeUndefined();
});

describe("REST and GraphQL resource authorization parity (M2-15 AC-06)", () => {
  function endpoints(prisma: PrismaService) {
    const service = new AdminResourceService(prisma);
    return { rest: new AdminController(service, {} as never), gql: new AdminResourcesResolver(service) };
  }
  const context = (user: { id: string; permissions: string[] }) => ({ req: { user } }) as never;

  it("denies missing read grants before touching either database delegate", async () => {
    const findMany = vi.fn(), count = vi.fn(), findUnique = vi.fn();
    const { rest, gql } = endpoints(prismaMock({ notification: { findMany, count, findUnique } }));
    const user = { id: "owner", permissions: ["notifications.update", "notifications.read.all"] };
    await expect(rest.list("notifications", {}, user)).rejects.toBeInstanceOf(ForbiddenException);
    await expect(gql.adminResourceList({ name: "notifications" }, context(user))).rejects.toBeInstanceOf(ForbiddenException);
    await expect(rest.get("notifications", "n1", user)).rejects.toBeInstanceOf(ForbiddenException);
    await expect(gql.adminResourceRecord({ name: "notifications", id: "n1" }, context(user))).rejects.toBeInstanceOf(ForbiddenException);
    expect(findMany).not.toHaveBeenCalled();
    expect(count).not.toHaveBeenCalled();
    expect(findUnique).not.toHaveBeenCalled();
    expect(gql.adminRegisteredResourceNames(context(user))).not.toContain("notifications");
    expect(rest.all(undefined, user).some(resource => resource.name === "notifications")).toBe(false);
  });

  it("uses identical owner predicates for list/count and hides foreign records", async () => {
    const findMany = vi.fn().mockResolvedValue([{ id: "n1", userId: "owner", title: "Own" }]);
    const count = vi.fn().mockResolvedValue(1);
    const findUnique = vi.fn().mockResolvedValue({ id: "n2", userId: "other", title: "Foreign" });
    const { rest, gql } = endpoints(prismaMock({ notification: { findMany, count, findUnique } }));
    const user = { id: "owner", permissions: ["notifications.read"] };
    const restList = await rest.list("notifications", { page: 1, limit: 20 }, user);
    const gqlList = await gql.adminResourceList({ name: "notifications", page: 1, limit: 20 }, context(user));
    expect(gqlList).toEqual(restList);
    expect(findMany).toHaveBeenCalledTimes(2);
    for (const [query] of findMany.mock.calls) expect(query.where).toEqual({ userId: "owner" });
    for (const [query] of count.mock.calls) expect(query.where).toEqual({ userId: "owner" });
    await expect(rest.get("notifications", "n2", user)).rejects.toBeInstanceOf(NotFoundException);
    await expect(gql.adminResourceRecord({ name: "notifications", id: "n2" }, context(user))).rejects.toBeInstanceOf(NotFoundException);
    const all = { ...user, permissions: ["notifications.read", "notifications.read.all"] };
    expect(await rest.get("notifications", "n2", all)).toEqual({ id: "n2", title: "Foreign" });
    expect(await gql.adminResourceRecord({ name: "notifications", id: "n2" }, context(all))).toEqual({ id: "n2", title: "Foreign" });
  });

  it("does not expose personal token hashes, ownership or undeclared fields", async () => {
    const findUnique = vi.fn().mockResolvedValue({ id: "key1", userId: "owner", name: "Fixture", tokenHash: "fixture-hash", extra: "undeclared" });
    const { rest, gql } = endpoints(prismaMock({ apiToken: { findUnique } }));
    const owner = { id: "owner", permissions: ["api-tokens.read"] };
    const expected = { id: "key1", name: "Fixture" };
    expect(await rest.get("api-tokens", "key1", owner)).toEqual(expected);
    expect(await gql.adminResourceRecord({ name: "api-tokens", id: "key1" }, context(owner))).toEqual(expected);
    const other = { id: "other", permissions: ["api-tokens.read"] };
    await expect(rest.get("api-tokens", "key1", other)).rejects.toBeInstanceOf(NotFoundException);
    await expect(gql.adminResourceRecord({ name: "api-tokens", id: "key1" }, context(other))).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe("readable relation labels", () => {
  it("resolves unique IDs with a narrow projection and existing owner scope", async () => {
    const findMany = vi.fn().mockResolvedValue([{id:"one",title:"Title"}]);
    const service = new AdminResourceService(prismaMock({notification:{findMany}}));
    expect(await service.relationLabels("notifications", {field:"title",ids:["one","one","missing"]}, {id:"owner",permissions:["notifications.read"]})).toEqual([{id:"one",label:"Title"}]);
    expect(findMany).toHaveBeenCalledExactlyOnceWith({
      where:{AND:[{id:{in:["one","missing"]}},{userId:"owner"}]}, select:{id:true,title:true},take:2
    });
  });

  it("does not query unreadable resources, hidden fields, or oversized requests", async () => {
    const findMany=vi.fn();
    const service=new AdminResourceService(prismaMock({user:{findMany}}));
    expect(await service.relationLabels("users",{field:"email",ids:["one"]},{id:"viewer",permissions:[]})).toEqual([]);
    expect(await service.relationLabels("users",{field:"passwordHash",ids:["one"]},{id:"viewer",permissions:["users.read"]})).toEqual([]);
    await expect(service.relationLabels("users",{field:"email",ids:Array.from({length:101},(_,i)=>String(i))},{id:"viewer",permissions:["users.read"]})).rejects.toBeInstanceOf(BadRequestException);
    expect(findMany).not.toHaveBeenCalled();
  });
});

describe("configured slugs", () => {
  it("creates a slug from the category name and preserves an explicit slug", async () => {
    const create = vi.fn().mockImplementation(async ({data}) => ({id:"cat-1",...data}));
    const db = prismaMock({category:{create}});
    const service = new AdminResourceService(db);
    expect(await service.create("categories",{name:"Café Summer Sale",order:0},{id:"admin",permissions:["categories.create"]})).toMatchObject({slug:"cafe-summer-sale"});
    expect(await service.create("categories",{name:"Special title",slug:"manual-url",order:0},{id:"admin",permissions:["categories.create"]})).toMatchObject({slug:"manual-url"});
  });

  it("returns an actionable validation error instead of writing a blank slug", async () => {
    const create=vi.fn();
    const service = new AdminResourceService(prismaMock({category:{create}}));
    await expect(service.create("categories",{name:"你好"},{id:"admin",permissions:["categories.create"]})).rejects.toMatchObject({
      status:422, response:{code:"VALIDATION_ERROR",issues:{fieldErrors:{slug:["Enter a URL slug using letters a–z, digits, and hyphens."]}}}
    });
    expect(create).not.toHaveBeenCalled();
  });
});
