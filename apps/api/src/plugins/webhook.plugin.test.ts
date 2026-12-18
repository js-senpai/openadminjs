import { createHmac } from "node:crypto";
import { afterEach, expect, it, vi } from "vitest";
import type { JobHandler, ResourceLifecycleHooks } from "@openadminjs/plugin-sdk";
import { webhookBundledPlugin } from "./bundled/webhook.plugin";

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

it("queues allowed resource events and signs deliveries with a stable event ID", async () => {
  vi.stubEnv("REDIS_URL", "redis://localhost");
  vi.stubEnv("WEBHOOK_TEST_SECRET", "test-only-secret-".repeat(3));
  const hooks = new Map<string, ResourceLifecycleHooks>();
  let jobs: JobHandler[] = [];
  await webhookBundledPlugin.register({
    config: { url: "https://example.test/hooks", secretEnv: "WEBHOOK_TEST_SECRET", resources: ["posts"] },
    pluginId: "io.openadminjs.webhook",
    registerResourceHooks: (name: string, value: ResourceLifecycleHooks) => hooks.set(name, value),
    registerSurface: (surface: { jobs: JobHandler[] }) => { jobs = surface.jobs; }
  } as never);
  const create = vi.fn().mockResolvedValue({});
  await hooks.get("posts")?.afterDelete?.({ prisma: { jobLog: { create } }, resourceName: "posts", id: "p1", user: { id: "u1" } } as never);
  expect(create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({
    name: "plugin.system", payload: expect.objectContaining({ system: true, data: { event: "resource.deleted", resource: "posts", id: "p1", actorId: "u1" } })
  }) }));
  expect(hooks.has("users")).toBe(false);
  const fetchMock = vi.fn(async (_url: URL, _options: RequestInit) => ({ ok: true, body: null }));
  vi.stubGlobal("fetch", fetchMock);
  await jobs[0]!.handler({ payload: { event: "resource.deleted" }, jobId: "plugin-test", prisma: {} });
  const options = fetchMock.mock.calls[0]![1] as { body: string; headers: Record<string, string> };
  const signature = createHmac("sha256", process.env.WEBHOOK_TEST_SECRET!)
    .update(options.headers["x-openadminjs-timestamp"] + "." + options.body).digest("hex");
  expect(options.headers["x-openadminjs-signature"]).toBe("sha256=" + signature);
  expect(JSON.parse(options.body)).toEqual({ eventId: "plugin-test", event: "resource.deleted" });
});
