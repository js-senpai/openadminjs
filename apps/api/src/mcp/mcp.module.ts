import { Module } from "@nestjs/common";
import { AdminModule } from "../admin/admin.module";
import { AuthModule } from "../auth/auth.module";
import { McpAuthGuard, McpSettings } from "./mcp-auth";
import { McpController, McpMetadataController } from "./mcp.controller";
import { McpTools } from "./mcp-tools";

@Module({
  imports: [AdminModule, AuthModule],
  controllers: [McpController, McpMetadataController],
  providers: [McpSettings, McpAuthGuard, McpTools]
})
export class McpModule {}
