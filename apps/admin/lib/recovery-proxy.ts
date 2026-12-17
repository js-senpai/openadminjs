import type { NextRequest } from "next/server";
import { authFailure, authJson, authUpstream, readRecovery } from "./auth-proxy";
import { isSameOrigin } from "./server-api";

export async function recoveryProxy(req: NextRequest, operation: "forgot" | "reset") {
  if (!isSameOrigin(req)) return authJson({ message: "Invalid origin" }, 403);
  try {
    const body = await readRecovery(req, operation);
    const result = await authUpstream(`/auth/password/${operation}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body)
    }, req.signal);
    if (result.ok && result.data.ok === true) return authJson({ ok: true });
    if (result.status === 429) return authJson({ message: "Too many requests" }, 429,
      result.retryAfter ? { "retry-after": result.retryAfter } : {});
    if (result.status === 400) return authJson({ message: "Password recovery could not be completed" }, 400);
    return authJson({ message: "Password recovery temporarily unavailable" }, 502);
  } catch (error) {
    return authFailure(error, "Password recovery temporarily unavailable");
  }
}
