import { describe, expect, it, vi } from "vitest";
import { Prisma } from "@prisma/client";
import { PublicUserManagementService } from "./public-user-management";

function fixture(count = 1) {
  const tx = {
    user: { updateMany: vi.fn().mockResolvedValue({ count }), deleteMany: vi.fn().mockResolvedValue({ count }) },
    session: { updateMany: vi.fn().mockResolvedValue({ count: 2 }) },
    apiToken: { updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
    passwordResetToken: { updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
    auditLog: { create: vi.fn().mockResolvedValue({}) }
  };
  const db = { $transaction: (fn: (client: typeof tx) => unknown) => fn(tx) };
  return { tx, service: new PublicUserManagementService(db as never) };
}

describe("public account management", () => {
  it("requires a dedicated permission and forbids self changes", async () => {
    const { service, tx } = fixture();
    await expect(service.setStatus("target", { status: "blocked" }, { id: "actor", permissions: ["users.update"] })).rejects.toThrow();
    await expect(service.setStatus("actor", { status: "blocked" }, { id: "actor", permissions: ["*"] })).rejects.toThrow();
    expect(tx.user.updateMany).not.toHaveBeenCalled();
  });
  it("only updates public-only accounts and revokes credentials in the same transaction", async () => {
    const { service, tx } = fixture();
    await expect(service.setStatus("target", { status: "blocked" }, { id: "actor", permissions: ["users.manage_public"] })).resolves.toEqual({ status: "blocked" });
    expect(tx.user.updateMany).toHaveBeenCalledWith({ where: { id: "target", roles: { some: { role: { realm: "public" } }, every: { role: { realm: "public" } } }, status: "active" }, data: { status: "blocked" } });
    expect(tx.session.updateMany).toHaveBeenCalled();
    expect(tx.apiToken.updateMany).toHaveBeenCalled();
    expect(tx.auditLog.create).toHaveBeenCalled();
  });
  it("rejects non-public targets and invalid status without revoking anything", async () => {
    const { service, tx } = fixture(0);
    await expect(service.setStatus("target", { status: "admin" }, { id: "actor", permissions: ["*"] })).rejects.toThrow();
    await expect(service.setStatus("target", { status: "active" }, { id: "actor", permissions: ["*"] })).rejects.toThrow();
    expect(tx.session.updateMany).not.toHaveBeenCalled();
  });
});

it("deletes only blocked public accounts without retained history and with a separate permission", async () => {
  const { service, tx } = fixture();
  await expect(service.delete("target", { id: "actor", permissions: ["users.manage_public"] })).rejects.toThrow();
  await expect(service.delete("actor", { id: "actor", permissions: ["*"] })).rejects.toThrow();
  expect(tx.user.deleteMany).not.toHaveBeenCalled();
  await service.delete("target", { id: "actor", permissions: ["users.manage_public", "users.delete_public"] });
  expect(tx.user.deleteMany).toHaveBeenCalledWith({ where: expect.objectContaining({ id: "target", status: "blocked", orders: { none: {} }, auditLogs: { none: {} }, posts: { none: {} } }) });
  expect(tx.auditLog.create).toHaveBeenCalledWith({ data: expect.objectContaining({ userId: "actor", resourceId: "target", action: "public.delete" }) });
});

it("rejects deletion when the target is ineligible", async () => {
  const { service, tx } = fixture(0);
  await expect(service.delete("target", { id: "actor", permissions: ["*"] })).rejects.toThrow();
  expect(tx.auditLog.create).not.toHaveBeenCalled();
});

it("reports concurrent deletion conflicts without exposing database details", async () => {
  const error = new Prisma.PrismaClientKnownRequestError("database detail", { code: "P2034", clientVersion: "test" });
  const service = new PublicUserManagementService({ $transaction: async () => { throw error; } } as never);
  await expect(service.delete("target", { id: "actor", permissions: ["*"] })).rejects.toMatchObject({ status: 409 });
});

it("rejects unsafe password and profile changes before touching the database", async () => {
  const { service, tx } = fixture();
  await expect(service.update("target", { password: "short" }, { id: "actor", permissions: ["*"] })).rejects.toThrow();
  await expect(service.update("target", { name: "Name", status: "active" }, { id: "actor", permissions: ["*"] })).rejects.toThrow();
  await expect(service.update("target", { role: "admin" }, { id: "actor", permissions: ["*"] })).rejects.toThrow();
  expect(tx.user.updateMany).not.toHaveBeenCalled();
});
it("only creates public members with validated credentials", async () => {
  const { service } = fixture();
  await expect(service.create({ email: "invalid", password: "long-enough-password" }, { id: "actor", permissions: ["*"] })).rejects.toThrow();
  await expect(service.create({ email: "valid@example.test", password: "long-enough-password", role: "admin" }, { id: "actor", permissions: ["*"] })).rejects.toThrow();
});

it("revokes credentials on password reset and never audits the password", async () => {
  const { service, tx } = fixture();
  await service.update("target", { password: "a-long-test-password" }, { id: "actor", permissions: ["*"] });
  const write = tx.user.updateMany.mock.calls[0]?.[0] as unknown as { data: { passwordHash: string } };
  expect(write.data.passwordHash).toMatch(/^\$2[aby]\$/);
  expect(tx.session.updateMany).toHaveBeenCalled();
  expect(tx.apiToken.updateMany).toHaveBeenCalled();
  expect(tx.passwordResetToken.updateMany).toHaveBeenCalled();
  expect(JSON.stringify(tx.auditLog.create.mock.calls)).not.toContain("a-long-test-password");
});
