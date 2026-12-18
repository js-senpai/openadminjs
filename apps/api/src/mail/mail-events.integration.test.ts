import { randomUUID } from "node:crypto";
import { expect, it, vi } from "vitest";
import { PrismaService } from "../common/prisma.service";
import { AuthService } from "../auth/auth.service";
import { EmailVerificationService } from "./email-verification.service";
import { MailOutboxWorker } from "./mail-outbox.worker";
import { mailOutboxId } from "./mail-outbox";

it.skipIf(process.env.OPENADMIN_MAIL_DB_TEST !== "1")("verifies a pending account and delivers its welcome once", async () => {
  if (!/^postgresql:\/\/openadminjs:openadminjs@localhost:5432\/openadminjs(?:\?|$)/.test(process.env.DATABASE_URL ?? "")) throw Error("Disposable CI PostgreSQL required");
  const db = new PrismaService(), email = randomUUID() + "@example.test";
  const mail = { sendEmailVerification: vi.fn(async (_email: string, _name: string, _token: string) => undefined),
    sendWelcome: vi.fn(async () => undefined), isSimulated: () => false };
  let id = "";
  try {
    id = (await db.user.create({ data: { email, passwordHash: "fixture", status: "pending" } })).id;
    const verification = new EmailVerificationService(db, mail as never);
    await Promise.all([verification.request(email), verification.request(email)]);
    expect(mail.sendEmailVerification).toHaveBeenCalledTimes(1);
    const token = mail.sendEmailVerification.mock.calls[0]![2];
    const auth = new AuthService(db, {} as never, {} as never);
    await auth.verifyEmail(token);
    await expect(auth.verifyEmail(token)).rejects.toThrow();
    const eventId = mailOutboxId("welcome", id);
    expect((await db.jobLog.findUnique({ where: { id: eventId } }))?.status).toBe("mail.outbox.pending");
    const worker = new MailOutboxWorker(db, mail as never);
    await Promise.all([worker.drain(), worker.drain()]);
    expect(mail.sendWelcome).toHaveBeenCalledTimes(1);
    expect((await db.jobLog.findUnique({ where: { id: eventId } }))?.status).toBe("mail.outbox.accepted");
  } finally {
    if (id) {
      await db.jobLog.deleteMany({ where: { id: mailOutboxId("welcome", id) } });
      await db.auditLog.deleteMany({ where: { userId: id } });
      await db.user.deleteMany({ where: { id } });
    }
    await db.$disconnect();
  }
}, 30000);
