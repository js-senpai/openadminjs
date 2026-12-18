import { Module } from "@nestjs/common";
import { AdminModule } from "../admin/admin.module";
import { PrismaService } from "../common/prisma.service";
import { McpController } from "./mcp.controller";
import { McpAuthService } from "./mcp-auth";

@Module({ imports: [AdminModule], controllers: [McpController], providers: [McpAuthService, PrismaService] })
export class McpModule {}
