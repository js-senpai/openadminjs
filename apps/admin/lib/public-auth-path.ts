export function isPublicAuthPath(pathname: string): boolean {
  return pathname === "/login" || pathname.startsWith("/login/") ||
    pathname === "/forgot-password" || pathname === "/reset-password" || pathname === "/verify-email";
}
