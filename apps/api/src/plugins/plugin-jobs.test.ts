import { expect, it, vi } from "vitest";
import { PluginJobsService, runPluginJob } from "./plugin-jobs.service";
import { pluginRuntime } from "./plugin-runtime";

it("signals a job deadline and stops waiting for an uncooperative handler", async () => {
  let signal: AbortSignal | undefined;
  await expect(runPluginJob(s => { signal = s; return new Promise(() => {}); }, 10)).rejects.toThrow();
  expect(signal?.aborted).toBe(true);
  await expect(runPluginJob(() => 42, 1000)).resolves.toBe(42);
});

it("rechecks the actor's current permissions before executing a job", async () => {
  const handler = vi.fn();
  pluginRuntime.register("test.jobs", { jobs: [{ name: "sync", permission: "items.update", handler }] });
  const updateMany = vi.fn(async () => ({ count: 1 }));
  const db = {
    jobLog: { findUnique: async () => ({ status: "plugin.pending", payload: { plugin: "test.jobs", name: "sync", actorId: "u", data: {} } }), updateMany },
    user: { findUnique: async () => ({ id: "u", email: "u@example.test", status: "active", roles: [{ role: { realm: "admin", permissions: [{ permission: { name: "jobs.dispatch" } }] } }] }) }
  };
  try {
    const service = new PluginJobsService(db as never);
    await expect(service.execute({ data: { intentId: "plugin-" + "a".repeat(64) }, attemptsMade: 0 } as never)).rejects.toThrow("not permitted");
    expect(handler).not.toHaveBeenCalled();
    expect(updateMany).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ status: "plugin.failed" }) }));
    db.user.findUnique = async () => ({ id: "u", email: "u@example.test", status: "active", roles: [{ role: { realm: "admin", permissions: ["jobs.dispatch", "items.update"].map(name => ({ permission: { name } })) } }] });
    await service.execute({ data: { intentId: "plugin-" + "a".repeat(64) }, attemptsMade: 0 } as never);
    expect(handler).toHaveBeenCalledWith(expect.objectContaining({ jobId: expect.any(String), user: expect.objectContaining({ id: "u" }) }));
  } finally { pluginRuntime.removeBySource("test.jobs"); }
});
