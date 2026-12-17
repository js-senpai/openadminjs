import { NextRequest, NextResponse } from "next/server";
import { TOKEN_COOKIE_AT, TOKEN_COOKIE_RT, isTokenFresh } from "./lib/tokens";

import { isPublicAuthPath } from "./lib/public-auth-path";

const PUBLIC_PREFIXES = [ "/api", "/_next", "/brand", "/icons"];
export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (isPublicAuthPath(pathname)) {
    const response = NextResponse.next();
    response.headers.set("referrer-policy", "no-referrer");
    response.headers.set("cache-control", "no-store");
    return response;
  }
  if (PUBLIC_PREFIXES.some(p => pathname === p || pathname.startsWith(p + "/")) || pathname === "/favicon.ico") return NextResponse.next();
  // Let the same-origin client perform a single-flight refresh; middleware must not race it.
  if (isTokenFresh(req.cookies.get(TOKEN_COOKIE_AT)?.value) || req.cookies.get(TOKEN_COOKIE_RT)?.value) return NextResponse.next();
  // The URL seen by middleware can name the internal HTTP listener.
  const configured = process.env.ADMIN_ORIGIN?.split(",")[0]?.trim();
  const publicOrigin = configured && URL.canParse(configured) ? new URL(configured) : null;
  const origin = publicOrigin && ["http:", "https:"].includes(publicOrigin.protocol) && !publicOrigin.username && !publicOrigin.password
    ? publicOrigin.origin : req.nextUrl.origin;
  const loginUrl = new URL("/login", origin);
  loginUrl.searchParams.set("next", pathname);
  const response = NextResponse.redirect(loginUrl);
  response.headers.set("cache-control", "no-store");
  return response;
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon\\.ico|brand/|icons/).*)"] };
