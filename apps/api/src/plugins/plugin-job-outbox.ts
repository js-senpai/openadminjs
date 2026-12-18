import { createHash, randomUUID } from "node:crypto";
import type { Prisma } from "@prisma/client";

export async function enqueueSystemPluginJob(tx: Pick<Prisma.TransactionClient, "jobLog">, plugin: string, name: string, data: Prisma.InputJsonValue) {
  const id = "plugin-" + createHash("sha256").update(randomUUID()).digest("hex");
  await tx.jobLog.create({ data: { id, name: "plugin.system", status: "plugin.pending", payload: { plugin, name, data, system: true } } });
  return id;
}
