import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { PrismaService } from "../common/prisma.service";
import { StoreController } from "./store.controller";
import { PaymentModule } from "./payment/payment.module";
import { PublicFilesController } from "./public-files.controller";

@Module({
  imports: [AuthModule, PaymentModule],
  controllers: [StoreController, PublicFilesController],
  providers: [PrismaService]
})
export class StoreModule {}
