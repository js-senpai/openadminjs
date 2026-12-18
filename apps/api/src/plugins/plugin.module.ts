import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { PluginDispatcher } from "./plugin-dispatch";
import { PluginDispatchController } from "./plugin-dispatch.controller";
import { PluginJobsService } from "./plugin-jobs.service";
import { PluginJobsController } from "./plugin-jobs.controller";

@Module({ imports: [AuthModule], controllers: [PluginDispatchController, PluginJobsController], providers: [PluginDispatcher, PluginJobsService] })
export class PluginModule {}
