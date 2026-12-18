import { Inject, Injectable, Logger } from "@nestjs/common";
import { createHash, randomBytes } from "node:crypto";
import { PrismaService } from "../common/prisma.service";
import { MailService } from "./mail.service";

@Injectable()
export class EmailVerificationService {
  private readonly logger = new Logger(EmailVerificationService.name);
  constructor(@Inject(PrismaService) private readonly db: PrismaService, @Inject(MailService) private readonly mail: MailService) {}
  async request(email: string) {
    try {
      const token = randomBytes(32).toString("base64url");
      const tokenHash = createHash("sha256").update(token).digest("hex");
      const lifetime = 24 * 60 * 60 * 1000;
      const target = await this.db.$transaction(async tx => {
        const user = await tx.user.findUnique({ where: { email: email.trim().toLowerCase() } });
        if (!user || !["pending", "unverified"].includes(user.status)) return null;
        const locked = await tx.user.updateMany({ where: { id: user.id, status: user.status }, data: { refreshTokenHash: null } });
        if (!locked.count) return null;
        const now = Date.now();
        const recent = await tx.emailVerificationToken.findFirst({ where: { userId: user.id, usedAt: null, expiresAt: { gt: new Date(now + lifetime - 60000) } } });
        if (recent) return null;
        await tx.emailVerificationToken.updateMany({ where: { userId: user.id, usedAt: null }, data: { usedAt: new Date(now) } });
        await tx.emailVerificationToken.create({ data: { userId: user.id, tokenHash, expiresAt: new Date(now + lifetime) } });
        return { email: user.email, name: user.name ?? user.email };
      });
      if (target) await this.mail.sendEmailVerification(target.email, target.name, token);
    } catch { this.logger.warn("Email verification delivery requires review"); }
    return { ok: true };
  }
}
