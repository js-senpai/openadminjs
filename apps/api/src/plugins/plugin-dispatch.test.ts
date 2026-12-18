import { describe, expect, it, vi } from "vitest";
import { lastValueFrom, of } from "rxjs";
import type { ExecutionContext } from "@nestjs/common";
import { matchPluginRoute, PluginDispatcher, validatePluginRoutes } from "./plugin-dispatch";
import { PluginApiInterceptor } from "./plugin-api.interceptor";
import { pluginRuntime } from "./plugin-runtime";

describe("plugin dispatch", () => {
  it("matches only declared method and path segments", () => {
    expect(matchPluginRoute("/items/:id", "/items/a")).toEqual({ id: "a" });
    expect(matchPluginRoute("/items/:id", "/items/a/extra")).toBeNull();
    expect(matchPluginRoute("/items/:id", "/items/../secret")).toBeNull();
    expect(matchPluginRoute("/items/:id", "/items/%2f")).toBeNull();
  });
  it("rejects overlapping routes and repeated parameter names", () => {
    const route = { method: "GET" as const, path: "/items/:id", handler: () => null };
    expect(() => validatePluginRoutes([route, { ...route, path: "/items/new" }])).toThrow("Ambiguous");
    expect(() => validatePluginRoutes([{ ...route, path: "/:id/:id" }])).toThrow("Duplicate");
    expect(() => validatePluginRoutes([route, { ...route, method: "POST" }])).not.toThrow();
  });
  it("awaits asynchronous request hooks before invoking the handler", async () => {
    const events: string[] = [];
    pluginRuntime.register("test.async", { api: {
      async beforeRequest() { await Promise.resolve(); events.push("before"); },
      async afterRequest() { await Promise.resolve(); events.push("after"); }
    } });
    const ctx = { getType: () => "http", switchToHttp: () => ({
      getRequest: () => ({ method: "GET", path: "/test" }), getResponse: () => ({ statusCode: 200 })
    }) } as unknown as ExecutionContext;
    try {
      const next = { handle: vi.fn(() => { events.push("handler"); return of("ok"); }) };
      expect(await lastValueFrom(new PluginApiInterceptor().intercept(ctx, next))).toBe("ok");
      expect(events).toEqual(["before", "handler", "after"]);
    } finally { pluginRuntime.removeBySource("test.async"); }
  });
  it("requires the declared permission before executing a route", async () => {
    const handler = vi.fn(() => ({ ok: true }));
    pluginRuntime.register("test.routes", { api: { routes: [{ method: "GET", path: "/items/:id", permission: "items.read", handler }] } });
    try {
      const dispatcher = new PluginDispatcher({} as never);
      await expect(dispatcher.dispatch("test.routes", "GET", "/items/one", { user: { id: "u", email: "", permissions: [] } })).rejects.toThrow();
      expect(handler).not.toHaveBeenCalled();
      await expect(dispatcher.dispatch("test.routes", "GET", "/items/one", { user: { id: "u", email: "", permissions: ["items.read"] } })).resolves.toEqual({ ok: true });
      expect(handler).toHaveBeenCalledWith(expect.objectContaining({ params: { id: "one" } }));
    } finally { pluginRuntime.removeBySource("test.routes"); }
  });
});
