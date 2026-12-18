import { randomUUID } from "node:crypto";
import { Queue } from "bullmq";
import { expect, it } from "vitest";
import { PrismaService } from "../common/prisma.service";
import { PluginJobsService } from "./plugin-jobs.service";
import { pluginRuntime } from "./plugin-runtime";

it.skipIf(process.env.OPENADMIN_PLUGIN_JOB_DB_TEST !== "1")("executes a registered plugin job once with current permissions", async () => {
  if (!/^postgresql:\/\/openadminjs:openadminjs@localhost:5432\/openadminjs(?:\?|$)/.test(process.env.DATABASE_URL ?? "") ||
      !/^redis:\/\/(?:localhost:6379|127\.0\.0\.1:16379)$/.test(process.env.REDIS_URL ?? "")) throw Error("Disposable CI services required");
  const db = new PrismaService(), service = new PluginJobsService(db);
  const observer = new Queue("openadmin-plugin-jobs", { connection: { url: process.env.REDIS_URL!, maxRetriesPerRequest: 1 } });
  const suffix = randomUUID(), ids: string[] = [];
  let calls = 0;
  try {
    const role = await db.role.create({ data: { name: "plugin-test-" + suffix, label: suffix } });
    for (const name of ["jobs.dispatch", "plugins.execute"]) {
      const p = await db.permission.upsert({ where: { name }, create: { name, label: suffix }, update: {} });
      await db.rolePermission.create({ data: { roleId: role.id, permissionId: p.id } });
    }
    const user = await db.user.create({ data: { email: suffix + "@example.test", passwordHash: "fixture", roles: { create: { roleId: role.id } } } });
    pluginRuntime.register("test.integration", { jobs: [{ name: "sync", handler: () => { calls++; } }] });
    service.onModuleInit();
    const key = randomUUID(), actor = { id: user.id, permissions: ["jobs.dispatch", "plugins.execute"] };
    const results = await Promise.all([service.dispatch("test.integration", "sync", key, { value: 1 }, actor), service.dispatch("test.integration", "sync", key, { value: 1 }, actor)]);
    ids.push(results[0]!.id);
    expect(results[0]).toEqual(results[1]);
    await expect.poll(async () => (await db.jobLog.findUnique({ where: { id: ids[0] } }))?.status, { timeout: 15000, interval: 100 }).toBe("plugin.completed");
    expect(calls).toBe(1);
    await expect(service.dispatch("test.integration", "sync", key, { value: 2 }, actor)).rejects.toThrow();
  } finally {
    await service.onModuleDestroy();
    for (const id of ids) { try { await (await observer.getJob(id))?.remove(); } catch { /* Continue cleanup. */ } }
    await observer.close();
    await db.jobLog.deleteMany({ where: { id: { in: ids } } });
    await db.user.deleteMany({ where: { email: suffix + "@example.test" } });
    await db.role.deleteMany({ where: { name: "plugin-test-" + suffix } });
    await db.permission.deleteMany({ where: { label: suffix } });
    await db.$disconnect();
    pluginRuntime.removeBySource("test.integration");
  }
}, 30000);
