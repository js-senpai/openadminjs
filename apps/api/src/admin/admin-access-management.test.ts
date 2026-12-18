import { describe, expect, it, vi } from "vitest";
import { ForbiddenException, ConflictException } from "@nestjs/common";
import type { PrismaService } from "../common/prisma.service";
import { AdminAccessManagementService } from "./admin-access-management";
import { canGrantPermissions, isBuiltInAdminRole } from "./admin-access-policy";

describe("admin access policy", () => {
  it("only grants permissions held by the operator", () => {
    expect(canGrantPermissions(["posts.read"], ["posts.read"])).toBe(true);
    expect(canGrantPermissions(["posts.read"], ["posts.update"])).toBe(false);
    expect(canGrantPermissions(["posts.read"], ["*"])).toBe(false);
    expect(canGrantPermissions(["*"], ["*"])).toBe(true);
  });
  it("protects roles owned by seed", () => {
    expect(["admin", "editor", "viewer"].every(isBuiltInAdminRole)).toBe(true);
    expect(isBuiltInAdminRole("warehouse")).toBe(false);
  });
});

function fixture() {
  const role = { id: "r1", name: "writer", label: "Writer", realm: "admin", permissions: [{ permission: { name: "posts.read" } }], users: [] as { userId: string }[] };
  const tx = {
    user: { findUnique: vi.fn(async () => ({ status: "active", roles: [{ role: { ...role, permissions: ["roles.manage", "users.manage_admin", "posts.read"].map(name => ({ permission: { name } })) } }] })) },
    role: { findFirst: vi.fn(async () => role), findMany: vi.fn(async () => [role]), delete: vi.fn() },
    auditLog: { create: vi.fn() }
  };
  const prisma = { $transaction: async (fn: (client: typeof tx) => unknown) => fn(tx) };
  return { role, tx, service: new AdminAccessManagementService(prisma as unknown as PrismaService) };
}
const actor = { id: "operator", permissions: ["roles.manage", "users.manage_admin", "posts.read"] };
it("rejects self changes and permissions beyond the live operator grants", async () => {
  const { service } = fixture();
  await expect(service.saveUser("operator", { roleIds: ["r1"] }, actor)).rejects.toBeInstanceOf(ForbiddenException);
  await expect(service.saveRole(null, { name: "writer", label: "Writer", permissions: ["posts.update"] }, actor)).rejects.toBeInstanceOf(ForbiddenException);
});
it("protects built-in roles and refuses to delete assigned roles", async () => {
  const { service, role } = fixture();
  role.name = "admin";
  await expect(service.deleteRole("r1", actor)).rejects.toBeInstanceOf(ForbiddenException);
  role.name = "writer";
  role.users.push({ userId: "other" });
  await expect(service.deleteRole("r1", actor)).rejects.toBeInstanceOf(ConflictException);
});
it("rechecks live grants inside the transaction", async () => {
  const { service, tx } = fixture();
  tx.user.findUnique.mockResolvedValueOnce({ status: "blocked", roles: [] });
  await expect(service.deleteRole("r1", actor)).rejects.toBeInstanceOf(ForbiddenException);
  expect(tx.role.delete).not.toHaveBeenCalled();
});
