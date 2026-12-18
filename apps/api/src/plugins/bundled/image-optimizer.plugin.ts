import type { OpenAdminPlugin } from "@openadminjs/plugin-sdk";
import sharp from "sharp";

export async function optimizeImage(input: { filename: string; mimeType: string; contentBase64: string }) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(input.mimeType)) return input;
  if (input.contentBase64.length > 14 * 1024 * 1024) throw Error("Image exceeds processing limit");
  const bytes = Buffer.from(input.contentBase64, "base64");
  const image = sharp(bytes, { limitInputPixels: 25_000_000, failOn: "error" });
  const metadata = await image.metadata();
  if ((metadata.pages ?? 1) > 1) return input;
  const output = await image.rotate().webp({ quality: 80 }).timeout({ seconds: 10 }).toBuffer();
  if (output.length > 10 * 1024 * 1024) throw Error("Encoded image exceeds storage limit");
  return { filename: input.filename.replace(/\.[^.]+$/, "") + ".webp", mimeType: "image/webp", contentBase64: output.toString("base64") };
}

export const imageOptimizerBundledPlugin: OpenAdminPlugin = {
  id: "io.openadminjs.image-optimizer",
  version: "1.0.0",
  displayName: "WebP image optimizer",
  register({ registerSurface }) {
    registerSurface({ media: { transform: optimizeImage } });
  }
};
