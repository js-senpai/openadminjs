import { Injectable, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { Prisma, PrismaClient } from "@prisma/client";
import { isSqliteDatabaseUrl, sqliteJsonCodecExtension } from "./json-field-codec";

/** Preserve the original file URL and explicit operator pool settings. */
export function sqliteRuntimeUrl(url: string | undefined): string | undefined {
  if (!url || !isSqliteDatabaseUrl(url)) return undefined;
  const queryIndex = url.indexOf("?");
  const query = queryIndex < 0 ? "" : url.slice(queryIndex + 1);
  if (new URLSearchParams(query).has("connection_limit")) return url;
  return url + (queryIndex < 0 ? "?" : query === "" || url.endsWith("&") ? "" : "&") + "connection_limit=1";
}

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  constructor() {
    const sqliteUrl = sqliteRuntimeUrl(process.env.DATABASE_URL);
    super(sqliteUrl ? { datasourceUrl: sqliteUrl } : undefined);
    // Native JSON for new SQLite projects. Retain legacy compatibility only
    // when the generated Prisma schema still uses text for old JSON fields.
    const legacy = Prisma.dmmf.datamodel.models.find(model => model.name === "AuditLog")?.fields.some(field => field.name === "after" && field.type === "String");
    if (isSqliteDatabaseUrl(process.env.DATABASE_URL) && legacy) {
      return this.$extends(sqliteJsonCodecExtension() as Parameters<PrismaClient["$extends"]>[0]) as unknown as PrismaService;
    }
  }
  async onModuleInit() {
    await this.$connect();
    const url = process.env.DATABASE_URL;
    if (!isSqliteDatabaseUrl(url)) return;
    // In-memory databases cannot use WAL. File-backed databases must enable
    // it before accepting traffic, including existing generated applications.
    const path = url!.split("?")[0];
    const query = new URLSearchParams(url!.split("?")[1] ?? "");
    if (path === "file::memory:" || query.get("mode") === "memory") return;
    try {
      const result = await this.$queryRaw<Array<{ journal_mode: string }>>`PRAGMA journal_mode = WAL`;
      if (result[0]?.journal_mode?.toLowerCase() !== "wal") {
        throw new Error("SQLite WAL mode could not be enabled");
      }
    } catch {
      await this.$disconnect();
      throw new Error("SQLite WAL initialization failed; verify writable local database storage and stop competing writers");
    }
  }
  async onModuleDestroy() { await this.$disconnect(); }
}
