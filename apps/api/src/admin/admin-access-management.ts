import { BadRequestException, Body, ConflictException, Controller, Delete, ForbiddenException, Get, Inject, Injectable, NotFoundException, Param, Patch, Post, Query, UseGuards } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import bcrypt from "bcryptjs";
import { isEmail } from "class-validator";
import { AuthGuard, type RequestUser } from "../common/auth.guard";
import { RequireAuthRealm } from "../common/auth-realm.decorator";
import { CurrentUser } from "../common/current-user.decorator";
import { PrismaService } from "../common/prisma.service";
import { canGrantPermissions, isBuiltInAdminRole } from "./admin-access-policy";

type Actor = Pick<RequestUser, "id" | "permissions">;
const roleInclude = { permissions: { include: { permission: true } } } as const;
const userInclude = { roles: { include: { role: { include: roleInclude } } } } as const;
const permissionNames = (roles: { permissions: { permission: { name: string } }[] }[]) =>
  [...new Set(roles.flatMap(role => role.permissions.map(item => item.permission.name)))];
function requirePermission(permissions: readonly string[], name: string) {
  if (!permissions.includes("*") && !permissions.includes(name)) throw new ForbiddenException("Missing permission");
}
function objectBody(body: unknown, keys: string[]): Record<string, unknown> {
  if (!body || typeof body !== "object" || Array.isArray(body) || Object.keys(body).some(key => !keys.includes(key))) {
    throw new BadRequestException("Invalid request");
  }
  return body as Record<string, unknown>;
}
function identifier(value: unknown): string {
  if (typeof value !== "string" || !/^[A-Za-z0-9_-]{1,128}$/.test(value)) throw new BadRequestException("Invalid identifier");
  return value;
}
function stringList(value: unknown): string[] {
  if (!Array.isArray(value) || value.length > 200 || !value.every(item => typeof item === "string" && /^[A-Za-z0-9_.*-]{1,128}$/.test(item)) || new Set(value).size !== value.length) {
    throw new BadRequestException("Invalid list");
  }
  return value as string[];
}
function grant(operator: readonly string[], requested: readonly string[]) {
  if (!canGrantPermissions(operator, requested)) throw new ForbiddenException("Cannot grant or change permissions beyond your access");
}
function roleView(role: { id: string; name: string; label: string; permissions: { permission: { name: string } }[] }) {
  return { id: role.id, name: role.name, label: role.label, builtIn: isBuiltInAdminRole(role.name), permissions: permissionNames([role]) };
}

@Injectable()
export class AdminAccessManagementService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  private async transaction<T>(actor: Actor, permission: string, work: (tx: Prisma.TransactionClient, live: string[]) => Promise<T>): Promise<T> {
    requirePermission(actor.permissions, permission);
    try {
      return await this.prisma.$transaction(async tx => {
        const user = await tx.user.findUnique({ where: { id: actor.id }, include: userInclude });
        const live = permissionNames(user?.roles.filter(item => item.role.realm === "admin").map(item => item.role) ?? []);
        if (user?.status !== "active") throw new ForbiddenException("Operator is inactive");
        requirePermission(live, permission);
        return work(tx, live);
      }, { isolationLevel: "Serializable" });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && ["P2002", "P2034"].includes(error.code)) {
        throw new ConflictException("Access changed or the name already exists. Reload before retrying");
      }
      throw error;
    }
  }

  async roles(actor: Actor) {
    if (!["*", "roles.read", "roles.manage", "users.manage_admin"].some(p => actor.permissions.includes(p))) throw new ForbiddenException("Missing permission");
    const roles = await this.prisma.role.findMany({ where: { realm: "admin" }, include: roleInclude, orderBy: { name: "asc" } });
    const permissions = await this.prisma.permission.findMany({ select: { name: true, label: true }, orderBy: { name: "asc" } });
    return {
      roles: roles.map(role => ({ ...roleView(role), assignable: canGrantPermissions(actor.permissions, permissionNames([role])) })),
      permissions: permissions.filter(p => p.name !== "*" && !p.name.startsWith("public.") && canGrantPermissions(actor.permissions, [p.name]))
    };
  }

  async saveRole(id: string | null, body: unknown, actor: Actor) {
    requirePermission(actor.permissions, "roles.manage");
    const data = objectBody(body, id ? ["label", "permissions"] : ["name", "label", "permissions"]);
    const names = stringList(data.permissions);
    if (names.some(name => name === "*" || name.startsWith("public."))) throw new ForbiddenException("Only admin permissions can be assigned");
    if (typeof data.label !== "string" || !data.label.trim() || data.label.trim().length > 120) throw new BadRequestException("Invalid role label");
    if (!id && (typeof data.name !== "string" || !/^[a-z][a-z0-9_-]{1,63}$/.test(data.name) || isBuiltInAdminRole(data.name))) throw new BadRequestException("Invalid role name");
    if (id) identifier(id);
    return this.transaction(actor, "roles.manage", async (tx, live) => {
      grant(live, names);
      const found = await tx.permission.findMany({ where: { name: { in: names } }, select: { id: true, name: true } });
      if (found.length !== names.length) throw new BadRequestException("Unknown permission");
      let role;
      if (id) {
        const existing = await tx.role.findFirst({ where: { id, realm: "admin" }, include: { ...roleInclude, users: true } });
        if (!existing) throw new NotFoundException("Role not found");
        if (isBuiltInAdminRole(existing.name) || existing.users.some(item => item.userId === actor.id)) throw new ForbiddenException("Cannot change this role");
        grant(live, permissionNames([existing]));
        if (existing.users.length) {
          const affected = await tx.user.findMany({ where: { id: { in: existing.users.map(item => item.userId) } }, include: userInclude });
          for (const user of affected) grant(live, permissionNames(user.roles.filter(item => item.role.realm === "admin").map(item => item.role)));
        }
        await tx.rolePermission.deleteMany({ where: { roleId: id } });
        role = await tx.role.update({ where: { id }, data: { label: (data.label as string).trim() } });
        const userIds = existing.users.map(item => item.userId);
        const now = new Date();
        await tx.session.updateMany({ where: { userId: { in: userIds }, revokedAt: null }, data: { revokedAt: now } });
        await tx.apiToken.updateMany({ where: { userId: { in: userIds }, revokedAt: null }, data: { revokedAt: now } });
      } else {
        role = await tx.role.create({ data: { realm: "admin", name: data.name as string, label: (data.label as string).trim() } });
      }
      if (found.length) await tx.rolePermission.createMany({ data: found.map(p => ({ roleId: role.id, permissionId: p.id })) });
      await tx.auditLog.create({ data: { userId: actor.id, resource: "roles", resourceId: role.id, action: id ? "role.update" : "role.create", after: { permissions: names } } });
      return { id: role.id };
    });
  }

  async deleteRole(id: string, actor: Actor) {
    identifier(id);
    return this.transaction(actor, "roles.manage", async (tx, live) => {
      const role = await tx.role.findFirst({ where: { id, realm: "admin" }, include: { ...roleInclude, users: true } });
      if (!role) throw new NotFoundException("Role not found");
      if (isBuiltInAdminRole(role.name)) throw new ForbiddenException("Built-in roles cannot be deleted");
      grant(live, permissionNames([role]));
      if (role.users.length) throw new ConflictException("Role is assigned to users");
      await tx.role.delete({ where: { id } });
      await tx.auditLog.create({ data: { userId: actor.id, resource: "roles", resourceId: id, action: "role.delete" } });
      return { ok: true };
    });
  }

  async users(actor: Actor, after?: string) {
    requirePermission(actor.permissions, "users.manage_admin");
    if (after !== undefined) identifier(after);
    const users = await this.prisma.user.findMany({
      where: { roles: { some: { role: { realm: "admin" } } } },
      select: { id: true, email: true, name: true, status: true, roles: { where: { role: { realm: "admin" } }, select: { roleId: true } } },
      orderBy: { id: "asc" }, take: 101, ...(after ? { cursor: { id: after }, skip: 1 } : {})
    });
    return { users: users.slice(0, 100), nextCursor: users.length > 100 ? users[99]!.id : null };
  }

  async saveUser(id: string | null, body: unknown, actor: Actor) {
    requirePermission(actor.permissions, "users.manage_admin");
    const data = objectBody(body, id ? ["roleIds", "status"] : ["email", "name", "password", "roleIds"]);
    const ids = stringList(data.roleIds);
    if (!ids.length || ids.length > 20) throw new BadRequestException("Select between one and twenty roles");
    ids.forEach(identifier);
    if (id && identifier(id) === actor.id) throw new ForbiddenException("Cannot change your own access");
    if (id && data.status !== undefined && data.status !== "active" && data.status !== "blocked") throw new BadRequestException("Invalid status");
    let hash: string | undefined;
    let email: string | undefined;
    let name: string | null = null;
    if (!id) {
      if (typeof data.email !== "string" || data.email.length > 320 || !isEmail(data.email.trim()) ||
          typeof data.password !== "string" || data.password.length < 8 || Buffer.byteLength(data.password) > 72 || data.password.includes("\0") ||
          (data.name !== undefined && (typeof data.name !== "string" || data.name.length > 120))) throw new BadRequestException("Invalid account");
      email = data.email.trim().toLowerCase();
      name = typeof data.name === "string" ? data.name.trim() || null : null;
      hash = await bcrypt.hash(data.password, 12);
    }
    return this.transaction(actor, "users.manage_admin", async (tx, live) => {
      const roles = await tx.role.findMany({ where: { id: { in: ids }, realm: "admin" }, include: roleInclude });
      if (roles.length !== ids.length) throw new BadRequestException("Unknown admin role");
      grant(live, permissionNames(roles));
      let userId: string;
      if (id) {
        const user = await tx.user.findUnique({ where: { id }, include: userInclude });
        const adminRoles = user?.roles.filter(item => item.role.realm === "admin") ?? [];
        if (!user || !adminRoles.length) throw new NotFoundException("Admin account not found");
        grant(live, permissionNames(adminRoles.map(item => item.role)));
        await tx.userRole.deleteMany({ where: { userId: id, role: { realm: "admin" } } });
        await tx.user.update({ where: { id }, data: { ...(data.status ? { status: data.status as string } : {}), roles: { create: ids.map(roleId => ({ roleId })) } } });
        const now = new Date();
        await tx.session.updateMany({ where: { userId: id, revokedAt: null }, data: { revokedAt: now } });
        await tx.apiToken.updateMany({ where: { userId: id, revokedAt: null }, data: { revokedAt: now } });
        userId = id;
      } else {
        const user = await tx.user.create({ data: { email: email!, name, passwordHash: hash!, status: "active", roles: { create: ids.map(roleId => ({ roleId })) } } });
        userId = user.id;
      }
      await tx.auditLog.create({ data: { userId: actor.id, resource: "users", resourceId: userId, action: id ? "admin.access.update" : "admin.create",
        after: { roleIds: ids, ...(data.status ? { status: data.status as string } : {}) } } });
      return { id: userId };
    });
  }
}

@Controller("admin/access")
@UseGuards(AuthGuard)
@RequireAuthRealm("admin")
export class AdminAccessManagementController {
  constructor(@Inject(AdminAccessManagementService) private readonly service: AdminAccessManagementService) {}
  @Get("roles") roles(@CurrentUser() actor: RequestUser) { return this.service.roles(actor); }
  @Post("roles") createRole(@Body() body: unknown, @CurrentUser() actor: RequestUser) { return this.service.saveRole(null, body, actor); }
  @Patch("roles/:id") updateRole(@Param("id") id: string, @Body() body: unknown, @CurrentUser() actor: RequestUser) { return this.service.saveRole(id, body, actor); }
  @Delete("roles/:id") deleteRole(@Param("id") id: string, @CurrentUser() actor: RequestUser) { return this.service.deleteRole(id, actor); }
  @Get("users") users(@CurrentUser() actor: RequestUser, @Query("after") after?: string) { return this.service.users(actor, after); }
  @Post("users") createUser(@Body() body: unknown, @CurrentUser() actor: RequestUser) { return this.service.saveUser(null, body, actor); }
  @Patch("users/:id") updateUser(@Param("id") id: string, @Body() body: unknown, @CurrentUser() actor: RequestUser) { return this.service.saveUser(id, body, actor); }
}
