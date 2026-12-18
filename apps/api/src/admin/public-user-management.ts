import { BadRequestException, ConflictException, Controller, Delete, ForbiddenException, Get, Inject, Injectable, NotFoundException, Param, Patch, Post, Body, UseGuards, Optional } from "@nestjs/common";
import { isEmail } from "class-validator";
import { Prisma } from "@prisma/client";
import bcrypt from "bcryptjs";
import { AuthGuard, type RequestUser } from "../common/auth.guard";
import { RequireAuthRealm } from "../common/auth-realm.decorator";
import { CurrentUser } from "../common/current-user.decorator";
import { PrismaService } from "../common/prisma.service";
import { enqueueMailEvent } from "../mail/mail-outbox";
import { EmailVerificationService } from "../mail/email-verification.service";

type Actor = { id: string; permissions: string[] };
const publicOnly = { some: { role: { realm: "public" } }, every: { role: { realm: "public" } } };
function authorizePermission(actor: Actor) {
  if (!actor.permissions.includes("*") && !actor.permissions.includes("users.manage_public")) throw new ForbiddenException("Missing permission");
}
function authorize(id: string, actor: Actor) {
  authorizePermission(actor);
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(id)) throw new BadRequestException("Invalid user identifier");
}
function passwordHash(value: unknown): Promise<string> {
  if (typeof value !== "string" || value.length < 8 || Buffer.byteLength(value, "utf8") > 72 || value.includes("\0")) {
    throw new BadRequestException("Password must contain at least 8 characters and at most 72 UTF-8 bytes");
  }
  return bcrypt.hash(value, 12);
}
function validName(value: unknown): string | null {
  if (value === null) return null;
  if (typeof value !== "string" || !value.trim() || value.trim().length > 120) throw new BadRequestException("Invalid name");
  return value.trim();
}
@Injectable()
export class PublicUserManagementService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService, @Optional() @Inject(EmailVerificationService) private readonly verification?: EmailVerificationService) {}

  async get(id: string, actor: Actor) {
    authorize(id, actor);
    const user = await this.prisma.user.findFirst({ where: { id, roles: publicOnly }, select: { status: true, name: true } });
    return { ...(user ?? { status: null, name: null }), canDelete: actor.permissions.includes("*") || actor.permissions.includes("users.delete_public") };
  }

  async create(body: unknown, actor: Actor) {
    authorizePermission(actor);
    if (!body || typeof body !== "object" || Array.isArray(body)) throw new BadRequestException("Invalid account");
    const data = body as Record<string, unknown>;
    if (Object.keys(data).some(key => !["email", "password", "name", "requireEmailVerification"].includes(key)) ||
        (data.requireEmailVerification !== undefined && typeof data.requireEmailVerification !== "boolean") ||
        (data.requireEmailVerification === true && !this.verification) ||
        typeof data.email !== "string" || data.email.length > 320 || !isEmail(data.email.trim())) throw new BadRequestException("Invalid account");
    const email = data.email.trim().toLowerCase();
    const name = data.name === undefined ? null : validName(data.name);
    const hash = await passwordHash(data.password);
    const created = await this.prisma.$transaction(async tx => {
      const role = await tx.role.findUnique({ where: { name_realm: { name: "member", realm: "public" } }, select: { id: true } });
      if (!role) throw new NotFoundException("Public member role is not configured");
      const user = await tx.user.create({ data: { email, name, passwordHash: hash, status: data.requireEmailVerification ? "pending" : "active", roles: { create: { roleId: role.id } } }, select: { id: true, email: true, name: true, status: true } });
      await tx.auditLog.create({ data: { userId: actor.id, resource: "users", resourceId: user.id, action: "public.create" } });
      if (!data.requireEmailVerification) await enqueueMailEvent(tx, "welcome", user.id);
      return user;
    });
    if (data.requireEmailVerification) await this.verification?.request(email);
    return created;
  }

  async update(id: string, body: unknown, actor: Actor) {
    authorize(id, actor);
    if (id === actor.id) throw new ForbiddenException("Cannot change your own account");
    if (!body || typeof body !== "object" || Array.isArray(body) || Object.keys(body).length !== 1) throw new BadRequestException("Invalid account update");
    const data = body as Record<string, unknown>;
    if (Object.hasOwn(data, "status")) return this.setStatus(id, body, actor);
    const field = Object.keys(data)[0];
    if (field !== "name" && field !== "password") throw new BadRequestException("Invalid account update");
    const change = field === "name" ? { name: validName(data.name) } : { passwordHash: await passwordHash(data.password) };
    await this.prisma.$transaction(async tx => {
      const updated = await tx.user.updateMany({ where: { id, roles: publicOnly }, data: change });
      if (!updated.count) throw new NotFoundException("Public account not found");
      if (field === "password") {
        const now = new Date();
        await tx.session.updateMany({ where: { userId: id, revokedAt: null }, data: { revokedAt: now } });
        await tx.apiToken.updateMany({ where: { userId: id, revokedAt: null }, data: { revokedAt: now } });
        await tx.passwordResetToken.updateMany({ where: { userId: id, usedAt: null }, data: { usedAt: now } });
      }
      await tx.auditLog.create({ data: { userId: actor.id, resource: "users", resourceId: id, action: field === "name" ? "public.name" : "public.password.reset" } });
    });
    return { ok: true };
  }

  async setStatus(id: string, body: unknown, actor: Actor) {
    authorize(id, actor);
    if (id === actor.id) throw new ForbiddenException("Cannot change your own account");
    const status = body && typeof body === "object" && !Array.isArray(body) && Object.keys(body).length === 1
      ? (body as Record<string, unknown>).status : undefined;
    if (status !== "active" && status !== "blocked") throw new BadRequestException("Invalid account status");
    await this.prisma.$transaction(async tx => {
      const updated = await tx.user.updateMany({ where: { id, roles: publicOnly, status: status === "active" ? "blocked" : "active" }, data: { status } });
      if (!updated.count) throw new NotFoundException("Public account or requested transition not found");
      if (status === "blocked") {
        const now = new Date();
        await tx.session.updateMany({ where: { userId: id, revokedAt: null }, data: { revokedAt: now } });
        await tx.apiToken.updateMany({ where: { userId: id, revokedAt: null }, data: { revokedAt: now } });
        await tx.passwordResetToken.updateMany({ where: { userId: id, usedAt: null }, data: { usedAt: now } });
      }
      await tx.auditLog.create({ data: { userId: actor.id, resource: "users", resourceId: id, action: "public.status", after: { status } } });
    });
    return { status };
  }

  async delete(id: string, actor: Actor) {
    authorize(id, actor);
    if ((!actor.permissions.includes("*") && !actor.permissions.includes("users.delete_public")) || id === actor.id) {
      throw new ForbiddenException("Cannot delete this account");
    }
    try {
      await this.prisma.$transaction(async tx => {
        const deleted = await tx.user.deleteMany({ where: {
          id, status: "blocked", oidcKey: null, roles: publicOnly,
          orders: { none: {} }, posts: { none: {} }, auditLogs: { none: {} },
          notifications: { none: {} }, apiTokens: { none: {} },
          aiConversations: { none: {} }, aiArtifacts: { none: {} }
        } });
        if (!deleted.count) throw new ConflictException("Only blocked public accounts without linked history can be deleted");
        await tx.auditLog.create({ data: { userId: actor.id, resource: "users", resourceId: id, action: "public.delete" } });
      }, { isolationLevel: "Serializable" });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") {
        throw new ConflictException("Account changed during deletion. Reload before retrying");
      }
      throw error;
    }
    return { ok: true };
  }
}
@Controller("admin/users")
@UseGuards(AuthGuard)
@RequireAuthRealm("admin")
export class PublicUserManagementController {
  constructor(@Inject(PublicUserManagementService) private readonly service: PublicUserManagementService) {}
  @Post("public")
  create(@Body() body: unknown, @CurrentUser() user: RequestUser) { return this.service.create(body, user); }
  @Get(":id/management")
  get(@Param("id") id: string, @CurrentUser() user: RequestUser) { return this.service.get(id, user); }
  @Patch(":id/management")
  update(@Param("id") id: string, @Body() body: unknown, @CurrentUser() user: RequestUser) { return this.service.update(id, body, user); }
  @Delete(":id/management")
  delete(@Param("id") id: string, @CurrentUser() user: RequestUser) { return this.service.delete(id, user); }
}
