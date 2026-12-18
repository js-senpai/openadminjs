import { ConflictException, ForbiddenException, Inject, Injectable, Logger, OnModuleDestroy, OnModuleInit, ServiceUnavailableException } from "@nestjs/common";
import { Queue, UnrecoverableError, Worker, type Job } from "bullmq";
import { createHash } from "node:crypto";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../common/prisma.service";
import { hasExactPermission } from "../common/permission-policy";
import { pluginRuntime } from "./plugin-runtime";
import { pluginIdPattern } from "./plugin-dispatch";

const queueName = "openadmin-plugin-jobs";
const digest = (s: string) => createHash("sha256").update(s).digest("hex");
type Intent = { plugin: string; name: string; actorId?: string; data: unknown; fingerprint?: string; system?: boolean };
type QueueData = { intentId: string };
class PluginJobTimeout extends Error {}

export async function runPluginJob<T>(run: (signal: AbortSignal) => Promise<T> | T, limit?: number): Promise<T> {
  const controller = new AbortController();
  if (!limit) return run(controller.signal);
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const deadline = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(() => { reject(new PluginJobTimeout()); controller.abort(); }, limit);
    });
    return await Promise.race([Promise.resolve().then(() => run(controller.signal)), deadline]);
  } finally { if (timer) clearTimeout(timer); }
}

@Injectable()
export class PluginJobsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PluginJobsService.name);
  private queue?: Queue<QueueData>;
  private worker?: Worker<QueueData>;
  private timer?: ReturnType<typeof setInterval>;
  private relay?: Promise<void>;
  constructor(@Inject(PrismaService) private readonly db: PrismaService) {}
  onModuleInit() {
    const url = process.env.REDIS_URL?.trim();
    if (!url) return;
    const connection = { url, maxRetriesPerRequest: null };
    this.queue = new Queue(queueName, { connection: { url, maxRetriesPerRequest: 1, enableOfflineQueue: false, connectTimeout: 3000 } });
    this.worker = new Worker(queueName, job => this.execute(job), { connection, concurrency: 2 });
    this.queue.on("error", () => this.logger.warn("Plugin queue unavailable"));
    this.worker.on("error", () => this.logger.warn("Plugin worker unavailable"));
    this.timer = setInterval(() => { void this.reconcile(); }, 15000);
    this.timer.unref();
    void this.reconcile();
  }
  async onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
    await this.relay;
    await this.worker?.close();
    await this.queue?.close();
  }
  async dispatch(plugin: string, name: string, requestId: string, data: unknown, actor: { id: string; permissions: string[] }) {
    if (!this.queue) throw new ServiceUnavailableException("Plugin queue is disabled");
    if (!pluginIdPattern.test(plugin) || !/^[a-z][a-z0-9_-]{0,63}$/.test(name) ||
        typeof requestId !== "string" || !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(requestId)) {
      throw new ConflictException("Invalid plugin job identity");
    }
    const handler = pluginRuntime.getPluginJob(plugin, name);
    if (!handler || !hasExactPermission(actor.permissions, handler.permission ?? "plugins.execute") ||
        !hasExactPermission(actor.permissions, "jobs.dispatch")) throw new ForbiddenException("Plugin job not permitted");
    let json: string;
    try { json = JSON.stringify(data ?? null); } catch { throw new ConflictException("Invalid job data"); }
    if (Buffer.byteLength(json) > 16384) throw new ConflictException("Job data too large");
    const id = "plugin-" + digest(JSON.stringify([actor.id, plugin, name, requestId.toLowerCase()]));
    const intent: Intent = { plugin, name, actorId: actor.id, data: JSON.parse(json), fingerprint: digest(json) };
    try {
      await this.db.jobLog.create({ data: { id, name: "plugin:" + plugin + ":" + name, status: "plugin.pending", payload: intent as Prisma.InputJsonValue } });
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002") throw error;
      const existing = await this.db.jobLog.findUnique({ where: { id } });
      if (!existing || (existing.payload as Intent)?.fingerprint !== intent.fingerprint) throw new ConflictException("Request ID already used for different data");
    }
    await this.enqueue(id).catch(() => this.logger.warn("Plugin job remains pending"));
    return { id };
  }
  private async enqueue(id: string) {
    if (!this.queue) return;
    await this.queue.add("execute", { intentId: id }, { jobId: id, attempts: 3, backoff: { type: "exponential", delay: 1000 }, removeOnComplete: { age: 86400, count: 1000 }, removeOnFail: { age: 604800, count: 1000 } });
  }
  private reconcile() {
    if (!this.queue || this.relay) return this.relay;
    this.relay = (async () => {
      const rows = await this.db.jobLog.findMany({ where: { status: "plugin.pending" }, select: { id: true }, orderBy: { updatedAt: "asc" }, take: 100 });
      for (const row of rows) {
        try { await this.enqueue(row.id); } catch { this.logger.warn("Plugin job relay unavailable"); break; }
      }
    })().catch(() => this.logger.warn("Plugin job relay unavailable")).finally(() => { this.relay = undefined; });
    return this.relay;
  }
  async execute(job: Pick<Job<QueueData>, "data" | "attemptsMade">) {
    const id = job.data?.intentId;
    if (typeof id !== "string" || !/^plugin-[a-f0-9]{64}$/.test(id)) throw new UnrecoverableError("Invalid plugin job");
    const row = await this.db.jobLog.findUnique({ where: { id } });
    if (!row) throw new UnrecoverableError("Missing plugin job");
    if (row.status === "plugin.completed") return;
    const intent = row.payload as Intent | null;
    const handler = intent && pluginRuntime.getPluginJob(intent.plugin, intent.name);
    const system = row.name === "plugin.system" && intent?.system === true;
    const actor = intent?.actorId && !system ? await this.db.user.findUnique({ where: { id: intent.actorId }, include: { roles: { include: { role: { include: { permissions: { include: { permission: true } } } } } } } }) : null;
    const permissions = actor?.roles.filter(r => r.role.realm === "admin").flatMap(r => r.role.permissions.map(p => p.permission.name)) ?? [];
    if (!intent || !handler || (!system && (!actor || actor.status !== "active" || !hasExactPermission(permissions, "jobs.dispatch") ||
        !hasExactPermission(permissions, handler.permission ?? "plugins.execute")))) {
      await this.db.jobLog.updateMany({ where: { id, status: "plugin.pending" }, data: { status: "plugin.failed", error: "Permission or handler unavailable" } });
      throw new UnrecoverableError("Plugin job not permitted");
    }
    const claimed = await this.db.jobLog.updateMany({ where: { id, status: "plugin.pending" }, data: { status: "plugin.processing" } });
    if (!claimed.count) throw new UnrecoverableError("Plugin job requires reconciliation");
    try {
      await runPluginJob(signal => handler.handler({ payload: intent.data, jobId: id, prisma: this.db, signal, ...(actor ? { user: { id: actor.id, email: actor.email, permissions } } : {}) }), pluginRuntime.getJobRuntimeLimit(intent.plugin));
    } catch (error) {
      if (error instanceof PluginJobTimeout) {
        await this.db.jobLog.updateMany({ where: { id, status: "plugin.processing" }, data: { status: "plugin.review", error: "Plugin job exceeded runtime limit" } });
        throw new UnrecoverableError("Plugin job requires reconciliation");
      }
      await this.db.jobLog.updateMany({ where: { id, status: "plugin.processing" }, data: { status: job.attemptsMade < 2 ? "plugin.pending" : "plugin.failed", error: "Plugin job failed" } });
      throw Error("Plugin job failed");
    }
    await this.db.jobLog.updateMany({ where: { id, status: "plugin.processing" }, data: { status: "plugin.completed", error: null } });
  }
}
