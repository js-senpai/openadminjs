import { CallHandler, ExecutionContext, HttpException, Injectable, Logger, NestInterceptor } from "@nestjs/common";
import { defer, lastValueFrom, type Observable } from "rxjs";
import { pluginRuntime } from "./plugin-runtime";

@Injectable()
export class PluginApiInterceptor implements NestInterceptor {
  private readonly logger = new Logger(PluginApiInterceptor.name);
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== "http") return next.handle();
    const request = context.switchToHttp().getRequest<{
      method?: string; route?: { path?: string }; path?: string; body?: unknown;
      query?: Record<string, unknown>; user?: { id?: string; email?: string; permissions?: string[] };
    }>();
    const response = context.switchToHttp().getResponse<{ statusCode?: number }>();
    const method = request.method ?? "GET", path = request.route?.path ?? request.path ?? "/";
    const started = Date.now();
    const user = request.user?.id ? { id: request.user.id, email: request.user.email ?? "", permissions: request.user.permissions ?? [] } : undefined;
    return defer(async () => {
      const hooks = pluginRuntime.getApiHooks();
      for (const hook of hooks) await hook.beforeRequest?.({ method, path, body: request.body, query: request.query, user });
      let statusCode = response.statusCode ?? 200;
      try {
        return await lastValueFrom(next.handle(), { defaultValue: undefined });
      } catch (error) {
        statusCode = error instanceof HttpException ? error.getStatus() : 500;
        throw error;
      } finally {
        for (const hook of hooks) {
          try { await hook.afterRequest?.({ method, path, statusCode, durationMs: Date.now() - started, user }); }
          catch { this.logger.warn("Plugin afterRequest hook failed"); }
        }
      }
    });
  }
}
