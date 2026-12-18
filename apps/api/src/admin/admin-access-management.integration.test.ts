import { randomBytes } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { ForbiddenException } from "@nestjs/common";
import { expect, it } from "vitest";
import type { PrismaService } from "../common/prisma.service";
import { AdminAccessManagementService } from "./admin-access-management";

it.skipIf(process.env.OPENADMIN_ACCESS_DB_TEST !== "1")("manages access in a disposable database", async () => {
  const url = new URL(process.env.DATABASE_URL ?? "");
  if (!["127.0.0.1", "localhost"].includes(url.hostname) || url.pathname !== "/openadmin_qa_access_test") {
    throw new Error("Access test requires the disposable loopback database");
  }
  const prisma = new PrismaClient();
  const suffix = randomBytes(6).toString("hex");
  try {
    const permissions = await Promise.all(["*", "roles.manage", "users.manage_admin", "posts.read", "posts.update"].map(name =>
      prisma.permission.create({ data: { name, label: name } })));
    const root = await prisma.role.create({ data: { name: "root" + suffix, label: "Root", realm: "admin",
      permissions: { create: permissions.slice(0, 4).map(p => ({ permissionId: p.id })) } } });
    const operator = await prisma.user.create({ data: { email: "operator" + suffix + "@example.test", passwordHash: "unused",
      roles: { create: { roleId: root.id } } } });
    const actor = { id: operator.id, permissions: ["roles.manage", "users.manage_admin", "posts.read"] };
    // Use a separate limited operator so the live permission check has no wildcard.
    await prisma.rolePermission.deleteMany({ where: { roleId: root.id, permissionId: permissions[0]!.id } });
    const service = new AdminAccessManagementService(prisma as unknown as PrismaService);
    await expect(service.saveRole(null, { name: "denied", label: "Denied", permissions: ["posts.update"] }, actor)).rejects.toBeInstanceOf(ForbiddenException);
    const role = await service.saveRole(null, { name: "writer" + suffix, label: "Writer", permissions: ["posts.read"] }, actor);
    const account = await service.saveUser(null, { email: "writer" + suffix + "@example.test", password: "test-password-123", roleIds: [role.id] }, actor);
    const publicRole = await prisma.role.create({ data: { name: "member" + suffix, label: "Member", realm: "public" } });
    await prisma.userRole.create({ data: { userId: account.id, roleId: publicRole.id } });
    expect((await service.users(actor)).users.map(user => user.id)).toContain(account.id);
    await prisma.session.create({ data: { userId: account.id, realm: "admin", expiresAt: new Date(Date.now() + 60000) } });
    await service.saveUser(account.id, { roleIds: [role.id], status: "blocked" }, actor);
    expect(await prisma.userRole.count({ where: { userId: account.id, roleId: publicRole.id } })).toBe(1);
    expect(await prisma.session.count({ where: { userId: account.id, revokedAt: null } })).toBe(0);
    await expect(service.saveUser(operator.id, { roleIds: [role.id] }, actor)).rejects.toBeInstanceOf(ForbiddenException);
    await expect(service.deleteRole(role.id, actor)).rejects.toThrow();
    expect(await prisma.auditLog.count({ where: { userId: operator.id } })).toBe(3);
  } finally { await prisma.$disconnect(); }
}, 30000);
