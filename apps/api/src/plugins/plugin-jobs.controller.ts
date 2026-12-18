import { Body, Controller, ForbiddenException, Inject, Param, Post, UseGuards } from "@nestjs/common";
import { AuthGuard, type RequestUser } from "../common/auth.guard";
import { RequireAuthRealm } from "../common/auth-realm.decorator";
import { CurrentUser } from "../common/current-user.decorator";
import { hasExactPermission } from "../common/permission-policy";
import { PluginJobsService } from "./plugin-jobs.service";

@Controller("plugins/jobs")
@UseGuards(AuthGuard)
@RequireAuthRealm("admin")
export class PluginJobsController {
  constructor(@Inject(PluginJobsService) private readonly jobs: PluginJobsService) {}
  @Post(":plugin/:name")
  dispatch(@Param("plugin") plugin: string, @Param("name") name: string, @Body() body: { requestId?: string; data?: unknown }, @CurrentUser() user: RequestUser) {
    if (!hasExactPermission(user.permissions, "jobs.dispatch")) throw new ForbiddenException("Missing job permission");
    return this.jobs.dispatch(plugin, name, body?.requestId ?? "", body?.data, user);
  }
}
