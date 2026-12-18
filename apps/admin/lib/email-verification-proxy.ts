import type { NextRequest } from "next/server";
import { authFailure, authJson, authUpstream, readAuthRequest, AuthProxyFailure } from "./auth-proxy";
import { isSameOrigin } from "./server-api";

export async function emailVerificationProxy(req: NextRequest, operation: "verify" | "request") {
  if (!isSameOrigin(req)) return authJson({ message: "Invalid origin" }, 403);
  try {
    const data = await readAuthRequest(req);
    if (operation === "verify" ? typeof data.token !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(data.token) :
        typeof data.email !== "string" || !data.email.trim() || data.email.length > 320) throw new AuthProxyFailure(400);
    const body = operation === "verify" ? { token: data.token } : { email: data.email };
    const result = await authUpstream(operation === "verify" ? "/auth/email/verify" : "/auth/email/request", {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body)
    }, req.signal);
    if (result.ok && result.data.ok === true) return authJson({ ok: true });
    return authJson({ message: "Verification unavailable or link expired" }, [400, 429].includes(result.status) ? result.status : 502);
  } catch (error) { return authFailure(error); }
}
