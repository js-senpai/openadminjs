import { BadRequestException, ForbiddenException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { ApiRouteExtension, ResourceHookUser } from "@openadminjs/plugin-sdk";
import { hasExactPermission } from "../common/permission-policy";
import { PrismaService } from "../common/prisma.service";
import { pluginRuntime } from "./plugin-runtime";

export const pluginIdPattern = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/;
export function validPluginPath(path: string) {
  return typeof path === "string" && path.length <= 256 &&
    (path === "/" || /^\/(?:[a-zA-Z0-9_-]+|:[a-zA-Z][a-zA-Z0-9_]*)(?:\/(?:[a-zA-Z0-9_-]+|:[a-zA-Z][a-zA-Z0-9_]*))*$/.test(path));
}
export function matchPluginRoute(pattern: string, path: string): Record<string, string> | null {
  if (!validPluginPath(pattern) || !/^\/(?:[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*)?$/.test(path)) return null;
  const expected = pattern.split("/"), actual = path.split("/");
  if (expected.length !== actual.length) return null;
  const params: Record<string, string> = {};
  for (let i = 0; i < expected.length; i++) {
    const segment = expected[i]!;
    if (segment.startsWith(":")) Object.defineProperty(params, segment.slice(1), { value: actual[i], enumerable: true });
    else if (segment !== actual[i]) return null;
  }
  return params;
}
export function validatePluginRoutes(routes: ApiRouteExtension[]) {
  const seen: ApiRouteExtension[] = [];
  for (const route of routes) {
    if (!["GET", "POST", "PUT", "PATCH", "DELETE"].includes(route.method) || !validPluginPath(route.path) ||
        typeof route.handler !== "function" || (route.permission !== undefined && !/^[a-z][a-z0-9_.-]{1,127}$/.test(route.permission))) throw Error("Invalid plugin route");
    const segments = route.path.split("/");
    const names = segments.filter(segment => segment.startsWith(":"));
    if (new Set(names).size !== names.length) throw Error("Duplicate plugin route parameter");
    if (seen.some(previous => {
      const other = previous.path.split("/");
      return previous.method === route.method && other.length === segments.length &&
        segments.every((segment, index) => segment === other[index] || segment.startsWith(":") || other[index]!.startsWith(":"));
    })) throw Error("Ambiguous plugin route");
    seen.push(route);
  }
}
@Injectable()
export class PluginDispatcher {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}
  async dispatch(plugin: string, method: string, path: string, input: { body?: unknown; query?: Record<string, unknown>; user: ResourceHookUser }) {
    if (!pluginIdPattern.test(plugin) || path.length > 256) throw new BadRequestException("Invalid plugin route");
    for (const route of pluginRuntime.getPluginRoutes(plugin)) {
      const params = route.method === method ? matchPluginRoute(route.path, path) : null;
      if (!params) continue;
      if (!hasExactPermission(input.user.permissions, route.permission ?? "plugins.execute")) throw new ForbiddenException("Missing plugin permission");
      return route.handler({ ...input, params, prisma: this.prisma });
    }
    throw new NotFoundException("Plugin route not found");
  }
}
