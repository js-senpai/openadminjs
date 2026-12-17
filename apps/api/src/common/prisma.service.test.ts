import { afterEach, describe, expect, it } from "vitest";
import { isSqliteDatabaseUrl } from "./json-field-codec";
import { PrismaService, sqliteRuntimeUrl } from "./prisma.service";
import { vi } from "vitest";

describe("PrismaService SQLite wiring", () => {
  const original = process.env.DATABASE_URL;

  afterEach(() => {
    if (original === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = original;
  });

  it("detects SQLite from DATABASE_URL (used by PrismaService constructor)", () => {
    process.env.DATABASE_URL = "file:./dev.db";
    expect(isSqliteDatabaseUrl(process.env.DATABASE_URL)).toBe(true);

    process.env.DATABASE_URL = "postgresql://localhost/db";
    expect(isSqliteDatabaseUrl(process.env.DATABASE_URL)).toBe(false);
  });
});

describe("SQLite concurrency defaults", () => {
  it.each([
    ["file:./dev.db", "file:./dev.db?connection_limit=1"],
    ["file:./a%20b.db?socket_timeout=5", "file:./a%20b.db?socket_timeout=5&connection_limit=1"],
    ["file:./dev.db?", "file:./dev.db?connection_limit=1"],
    ["file:./dev.db?connection_limit=2", "file:./dev.db?connection_limit=2"],
    ["postgresql://localhost/db", undefined],
    ["mysql://localhost/db", undefined],
    [undefined, undefined]
  ])("normalizes only SQLite without an explicit pool setting (%s)", (url, expected) => {
    expect(sqliteRuntimeUrl(url)).toBe(expected);
  });

  it("enables WAL before readiness and fails closed when SQLite cannot enable it", async () => {
    const prior = process.env.DATABASE_URL;
    process.env.DATABASE_URL = "file:./fixture.db";
    const client = { $connect: vi.fn(), $disconnect: vi.fn(), $queryRaw: vi.fn().mockResolvedValueOnce([{journal_mode:"wal"}]).mockResolvedValueOnce([{journal_mode:"delete"}]) };
    try {
      await PrismaService.prototype.onModuleInit.call(client as unknown as PrismaService);
      expect(client.$connect).toHaveBeenCalledBefore(client.$queryRaw);
      await expect(PrismaService.prototype.onModuleInit.call(client as unknown as PrismaService)).rejects.toThrow("SQLite WAL initialization failed");
      expect(client.$disconnect).toHaveBeenCalledOnce();
    } finally {
      if (prior === undefined) delete process.env.DATABASE_URL;
      else process.env.DATABASE_URL = prior;
    }
  });

  it.each(["postgresql://localhost/db", "mysql://localhost/db", "file::memory:"])("does not change journal mode for %s", async url => {
    const prior = process.env.DATABASE_URL;
    process.env.DATABASE_URL = url;
    const client = { $connect: vi.fn(), $queryRaw: vi.fn() };
    try {
      await PrismaService.prototype.onModuleInit.call(client as unknown as PrismaService);
      expect(client.$connect).toHaveBeenCalledOnce();
      expect(client.$queryRaw).not.toHaveBeenCalled();
    } finally {
      if (prior === undefined) delete process.env.DATABASE_URL;
      else process.env.DATABASE_URL = prior;
    }
  });
});
