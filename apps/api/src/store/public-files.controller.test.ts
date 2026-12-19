import { NotFoundException } from "@nestjs/common";
import { afterEach, expect, it, vi } from "vitest";
import { LocalStorage } from "@openadminjs/storage";
import { PublicFilesController } from "./public-files.controller";

afterEach(() => vi.restoreAllMocks());

function setup(file: Record<string, unknown> | null) {
  const findUnique = vi.fn().mockResolvedValue(file);
  const controller = new PublicFilesController({ fileAsset: { findUnique } } as never);
  const response = { setHeader: vi.fn(), send: vi.fn() };
  return { controller, findUnique, response };
}

it("streams only explicitly public supported images with safe cache and content headers", async () => {
  vi.spyOn(LocalStorage.prototype, "read").mockResolvedValue(Buffer.from("image-bytes"));
  const { controller, response } = setup({ id: "file-1", isPublic: true, mimeType: "image/webp", path: "uploads/" + "a".repeat(48) });
  await controller.get("file-1", response as never);
  expect(response.setHeader).toHaveBeenCalledWith("Content-Type", "image/webp");
  expect(response.setHeader).toHaveBeenCalledWith("Cache-Control", "public, max-age=60, must-revalidate");
  expect(response.setHeader).toHaveBeenCalledWith("X-Content-Type-Options", "nosniff");
  expect(response.send).toHaveBeenCalledWith(Buffer.from("image-bytes"));
});

it("uses the same not-found response for private, unsupported and missing files", async () => {
  vi.spyOn(LocalStorage.prototype, "read");
  for (const file of [
    { id: "private", isPublic: false, mimeType: "image/png", path: "uploads/" + "a".repeat(48) },
    { id: "pdf", isPublic: true, mimeType: "application/pdf", path: "uploads/" + "b".repeat(48) },
    null
  ]) {
    const { controller, response } = setup(file);
    await expect(controller.get("unknown", response as never)).rejects.toBeInstanceOf(NotFoundException);
    expect(response.send).not.toHaveBeenCalled();
  }
});

it("hides files whose private storage object is unavailable", async () => {
  vi.spyOn(LocalStorage.prototype, "read").mockRejectedValue(new Error("private path detail"));
  const { controller, response } = setup({ id: "file-1", isPublic: true, mimeType: "image/png", path: "uploads/" + "a".repeat(48) });
  await expect(controller.get("file-1", response as never)).rejects.toBeInstanceOf(NotFoundException);
});
