import { BadRequestException } from "@nestjs/common";

export function publicFileUrl(id: string): string {
  const configured = process.env.PUBLIC_API_ORIGIN?.trim();
  if (!configured) throw new BadRequestException("Set PUBLIC_API_ORIGIN before publishing files");
  let origin: URL;
  try { origin = new URL(configured); }
  catch { throw new BadRequestException("PUBLIC_API_ORIGIN must be an absolute HTTPS origin"); }
  const localHttp = origin.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(origin.hostname) && process.env.NODE_ENV !== "production";
  if ((!localHttp && origin.protocol !== "https:") || origin.username || origin.password || origin.pathname !== "/" || origin.search || origin.hash) {
    throw new BadRequestException("PUBLIC_API_ORIGIN must be an absolute HTTPS origin");
  }
  return new URL(`/store/files/${encodeURIComponent(id)}`, origin).toString();
}
