import { Global, Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { PrismaService } from "../common/prisma.service";
import { MailService } from "./mail.service";
import { MailOutboxWorker } from "./mail-outbox.worker";
import { EmailVerificationService } from "./email-verification.service";

@Global()
@Module({
  imports: [ConfigModule],
  providers: [MailService, MailOutboxWorker, EmailVerificationService, PrismaService],
  exports: [MailService, EmailVerificationService]
})
export class MailModule {}
