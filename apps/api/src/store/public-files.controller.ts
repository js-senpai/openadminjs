import { Controller, Get, Inject, NotFoundException, Param, Res } from "@nestjs/common";
import type { Response } from "express";
import { LocalStorage } from "@openadminjs/storage";
import { PrismaService } from "../common/prisma.service";

const publicImageTypes = new Set(["image/png", "image/jpeg", "image/webp"]);

@Controller("store/files")
export class PublicFilesController {
  private readonly storage = new LocalStorage();

  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  @Get(":id")
  async get(@Param("id") id: string, @Res() response: Response) {
    const file = await this.prisma.fileAsset.findUnique({ where: { id } });
    if (!file || !file.isPublic || !publicImageTypes.has(file.mimeType)) throw new NotFoundException("File not found");

    let bytes: Buffer;
    try { bytes = await this.storage.read(file.path); }
    catch { throw new NotFoundException("File not found"); }

    response.setHeader("Content-Type", file.mimeType);
    response.setHeader("Content-Length", String(bytes.length));
    response.setHeader("Cache-Control", "public, max-age=60, must-revalidate");
    response.setHeader("X-Content-Type-Options", "nosniff");
    response.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
    response.send(bytes);
  }
}
