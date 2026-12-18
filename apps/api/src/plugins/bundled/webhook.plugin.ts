import { createHmac } from "node:crypto";
import type { Prisma } from "@prisma/client";
import type { OpenAdminPlugin } from "@openadminjs/plugin-sdk";
import { resources } from "../../resources/registry";
import { enqueueSystemPluginJob } from "../plugin-job-outbox";

type WebhookConfig = { url?: string; secretEnv?: string; resources?: string[] };
export const webhookBundledPlugin: OpenAdminPlugin<WebhookConfig> = {
  id: "io.openadminjs.webhook",
  version: "1.0.0",
  displayName: "Webhook bridge",
  register({ config, pluginId, registerResourceHooks, registerSurface }) {
    const url = new URL(config.url ?? "");
    if (url.protocol !== "https:" || url.username || url.password || !config.secretEnv ||
        !/^[A-Z][A-Z0-9_]{2,127}$/.test(config.secretEnv) || !process.env.REDIS_URL ||
        !Array.isArray(config.resources) || !config.resources.length) throw Error("Webhook requires HTTPS, secretEnv, resources and Redis");
    const secret = process.env[config.secretEnv];
    if (!secret || secret.length < 32) throw Error("Webhook signing secret is missing or too short");
    const allowed = new Set(config.resources);
    const emit = (prisma: unknown, event: string, resource: string, id: string, actorId: string) =>
      enqueueSystemPluginJob(prisma as Prisma.TransactionClient, pluginId, "deliver", { event, resource, id, actorId });
    registerSurface({ jobs: [{
      name: "deliver",
      async handler({ payload, jobId }) {
        const timestamp = Math.floor(Date.now() / 1000).toString();
        const body = JSON.stringify({ eventId: jobId, ...payload as Record<string, unknown> });
        const signature = createHmac("sha256", secret).update(timestamp + "." + body).digest("hex");
        const response = await fetch(url, {
          method: "POST", redirect: "error", signal: AbortSignal.timeout(8000), body,
          headers: { "content-type": "application/json", "x-openadminjs-event-id": jobId ?? "", "x-openadminjs-timestamp": timestamp, "x-openadminjs-signature": "sha256=" + signature }
        });
        await response.body?.cancel();
        if (!response.ok) throw Error("Webhook delivery failed");
      }
    }] });
    for (const resource of resources) {
      if (!allowed.has(resource.name) || ["users", "api-tokens", "settings", "audit-logs"].includes(resource.name)) continue;
      registerResourceHooks(resource.name, {
        async afterCreate(ctx) { await emit(ctx.prisma, "resource.created", ctx.resourceName, String((ctx.record as { id?: string }).id ?? ""), ctx.user.id); },
        async afterUpdate(ctx) { await emit(ctx.prisma, "resource.updated", ctx.resourceName, ctx.id, ctx.user.id); },
        async afterDelete(ctx) { await emit(ctx.prisma, "resource.deleted", ctx.resourceName, ctx.id, ctx.user.id); }
      });
    }
  }
};
