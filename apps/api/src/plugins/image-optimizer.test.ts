import { expect, it } from "vitest";
import sharp from "sharp";
import { optimizeImage } from "./bundled/image-optimizer.plugin";

it("encodes a real PNG as WebP and preserves non-images", async () => {
  const png = await sharp({ create: { width: 32, height: 32, channels: 3, background: "red" } }).png().toBuffer();
  const result = await optimizeImage({ filename: "photo.png", mimeType: "image/png", contentBase64: png.toString("base64") });
  expect(result.filename).toBe("photo.webp");
  expect((await sharp(Buffer.from(result.contentBase64, "base64")).metadata()).format).toBe("webp");
  const pdf = { filename: "file.pdf", mimeType: "application/pdf", contentBase64: "YWJj" };
  expect(await optimizeImage(pdf)).toEqual(pdf);
});
