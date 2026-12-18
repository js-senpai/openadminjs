import { createHash } from "node:crypto";
import type { Prisma } from "@prisma/client";

export type MailEventKind = "welcome" | "order-confirmation" | "order-refunded";
export function mailOutboxId(kind: MailEventKind, entityId: string) {
  return "mail-outbox-" + createHash("sha256").update(JSON.stringify([kind, entityId])).digest("hex");
}
export async function enqueueMailEvent(tx: Pick<Prisma.TransactionClient, "jobLog">, kind: MailEventKind, entityId: string) {
  const id = mailOutboxId(kind, entityId);
  await tx.jobLog.upsert({
    where: { id }, create: { id, name: "mail.outbox", status: "mail.outbox.pending", payload: { kind, entityId } }, update: {}
  });
}
