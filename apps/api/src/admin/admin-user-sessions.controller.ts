import { BadRequestException, Controller, Delete, ForbiddenException, Get, Inject, NotFoundException, Param, Query, UseGuards } from "@nestjs/common";
import { RequireAuthRealm } from "../common/auth-realm.decorator";
import { AuthGuard, type RequestUser } from "../common/auth.guard";
import { CurrentUser } from "../common/current-user.decorator";
import { RequirePermission } from "../common/permission.decorator";
import { hasExactPermission } from "../common/permission-policy";
import { PermissionsGuard } from "../common/permissions.guard";
import { PrismaService } from "../common/prisma.service";

const PAGE_SIZE = 20;

function checkId(id: string) {
  if (typeof id !== "string" || !/^[A-Za-z0-9_.@-]{1,128}$/.test(id) || id === "." || id === "..") {
    throw new BadRequestException("Invalid identifier");
  }
}

function requireUserRead(user: RequestUser) {
  if (!hasExactPermission(user.permissions, "users.read")) throw new ForbiddenException("User read permission required");
}

function activeSessions(userId: string, now: Date) {
  return { userId, realm: "admin", revokedAt: null, expiresAt: { gt: now } };
}

@Controller("admin/users/:userId/sessions")
@UseGuards(AuthGuard, PermissionsGuard)
@RequireAuthRealm("admin")
@RequirePermission("users.sessions.revoke")
export class AdminUserSessionsController {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  @Get()
  async list(@CurrentUser() user: RequestUser, @Param("userId") userId: string, @Query("cursor") cursor?: string) {
    requireUserRead(user);
    checkId(userId);
    if (cursor !== undefined) checkId(cursor);
    const rows = await this.prisma.session.findMany({
      where: {
        ...activeSessions(userId, new Date()),
        id: { not: user.sessionId, ...(cursor === undefined ? {} : { lt: cursor }) }
      },
      orderBy: { id: "desc" },
      take: PAGE_SIZE + 1,
      select: { id: true, createdAt: true, lastUsedAt: true, expiresAt: true }
    });
    const items = rows.slice(0, PAGE_SIZE);
    return { items, nextCursor: rows.length > PAGE_SIZE ? items.at(-1)!.id : null };
  }

  @Delete(":sessionId")
  async revoke(@CurrentUser() user: RequestUser, @Param("userId") userId: string, @Param("sessionId") sessionId: string) {
    requireUserRead(user);
    checkId(userId);
    checkId(sessionId);
    if (sessionId === user.sessionId) throw new NotFoundException("Active session not found");
    await this.prisma.$transaction(async (tx) => {
      const now = new Date();
      const revoked = await tx.session.updateMany({
        where: { ...activeSessions(userId, now), id: sessionId },
        data: { revokedAt: now }
      });
      if (!revoked.count) throw new NotFoundException("Active session not found");
      await tx.auditLog.create({
        data: { userId: user.id, action: "session.revoke", resource: "users", resourceId: userId, after: { sessionId, realm: "admin" } }
      });
    });
    return { ok: true };
  }
}
