import { All, BadRequestException, Controller, Inject, Param, Req, UseGuards } from "@nestjs/common";
import type { Request } from "express";
import { AuthGuard, type RequestUser } from "../common/auth.guard";
import { RequireAuthRealm } from "../common/auth-realm.decorator";
import { CurrentUser } from "../common/current-user.decorator";
import { PluginDispatcher } from "./plugin-dispatch";

@Controller("plugins/runtime")
@UseGuards(AuthGuard)
@RequireAuthRealm("admin")
export class PluginDispatchController {
  constructor(@Inject(PluginDispatcher) private readonly dispatcher: PluginDispatcher) {}
  @All([":plugin", ":plugin/*path"])
  handle(@Param("plugin") plugin: string, @Req() req: Request, @CurrentUser() user: RequestUser) {
    const raw = req.originalUrl.split("?")[0] ?? "";
    const prefix = "/plugins/runtime/" + plugin;
    if (!raw.startsWith(prefix) || raw.includes("%") || raw.includes("\\")) throw new BadRequestException("Invalid plugin path");
    return this.dispatcher.dispatch(plugin, req.method, raw.slice(prefix.length) || "/", { body: req.body, query: req.query as Record<string, unknown>, user: { id: user.id, email: user.email ?? "", permissions: user.permissions } });
  }
}
