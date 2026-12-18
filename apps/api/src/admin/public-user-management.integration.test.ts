import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { expect, it } from "vitest";
import { PublicUserManagementService } from "./public-user-management";

it.skipIf(process.env.OPENADMIN_PUBLIC_ACCOUNT_DB_TEST !== "1")("protects linked and mixed-realm accounts during concurrent deletion", async () => {
  if (!/^postgres(?:ql)?:\/\/openadminjs:openadminjs@localhost:5432\/openadminjs(?:\?|$)/.test(process.env.DATABASE_URL ?? "")) throw Error("Disposable CI PostgreSQL required");
  const db = new PrismaClient();
  const users: string[] = [];
  const roles: string[] = [];
  const orders: string[] = [];
  try {
    async function role(realm: string) {
      const row = await db.role.create({ data: { name: "delete-fixture-" + randomUUID(), realm, label: "Fixture" } });
      roles.push(row.id);
      return row.id;
    }
    async function account(roleIds: string[], status = "blocked") {
      const row = await db.user.create({ data: { email: randomUUID() + "@example.test", passwordHash: "fixture", status, roles: { create: roleIds.map(roleId => ({ roleId })) } } });
      users.push(row.id);
      return row.id;
    }
    const publicRole = await role("public");
    const adminRole = await role("admin");
    const actor = { id: await account([adminRole], "active"), permissions: ["*"] };
    const eligible = await account([publicRole]);
    const linked = await account([publicRole]);
    const mixed = await account([publicRole, adminRole]);
    const active = await account([publicRole], "active");
    const order = await db.order.create({ data: { userId: linked, total: 1, currency: "USD" } });
    orders.push(order.id);
    const service = new PublicUserManagementService(db as never);
    const concurrent = await Promise.allSettled([service.delete(eligible, actor), service.delete(eligible, actor)]);
    expect(concurrent.filter(result => result.status === "fulfilled")).toHaveLength(1);
    for (const id of [linked, mixed, active]) {
      await expect(service.delete(id, actor)).rejects.toThrow();
      expect(await db.user.findUnique({ where: { id } })).not.toBeNull();
    }
    expect(await db.auditLog.count({ where: { userId: actor.id, resourceId: eligible, action: "public.delete" } })).toBe(1);
  } finally {
    try {
      await db.auditLog.deleteMany({ where: { userId: { in: users } } });
      await db.order.deleteMany({ where: { id: { in: orders } } });
      await db.user.deleteMany({ where: { id: { in: users } } });
      await db.role.deleteMany({ where: { id: { in: roles } } });
    } finally { await db.$disconnect(); }
  }
}, 20000);
