import "reflect-metadata";
import { ExecutionContext, ForbiddenException, NotFoundException } from "@nestjs/common";
import { GUARDS_METADATA } from "@nestjs/common/constants";
import { Reflector } from "@nestjs/core";
import { describe, expect, it, vi } from "vitest";
import { AUTH_REALM_KEY } from "../common/auth-realm.decorator";
import { AuthGuard, type RequestUser } from "../common/auth.guard";
import { PERSONAL_API_TOKEN_KEY } from "../common/personal-api-token.decorator";
import { PermissionsGuard } from "../common/permissions.guard";
import type { PrismaService } from "../common/prisma.service";
import { AdminUserSessionsController } from "./admin-user-sessions.controller";

const actor = { id: "operator", sessionId: "current", realm: "admin", roles: [], permissions: ["users.read", "users.sessions.revoke"] } satisfies RequestUser;
function setup() {
  const session = {findMany:vi.fn(),updateMany:vi.fn()};
  const auditLog = {create:vi.fn()};
  const prisma = { session, $transaction: vi.fn(async (fn) => fn({session,auditLog})) };
  return { controller: new AdminUserSessionsController(prisma as unknown as PrismaService), session, auditLog };
}

describe("admin user sessions", () => {
  it("is admin JWT-only and requires the dedicated permission in both handlers", () => {
    const reflector = new Reflector();
    expect(reflector.get(AUTH_REALM_KEY, AdminUserSessionsController)).toBe("admin");
    expect(reflector.get(GUARDS_METADATA, AdminUserSessionsController)).toEqual([AuthGuard, PermissionsGuard]);
    for (const handler of [AdminUserSessionsController.prototype.list, AdminUserSessionsController.prototype.revoke]) {
      expect(reflector.get(PERSONAL_API_TOKEN_KEY, handler)).toBeUndefined();
      const context = (permissions: string[]) => ({
        getClass: () => AdminUserSessionsController, getHandler: () => handler,
        switchToHttp: () => ({getRequest: () => ({user:{permissions}})})
      }) as unknown as ExecutionContext;
      expect(new PermissionsGuard(reflector).canActivate(context(actor.permissions))).toBe(true);
      expect(() => new PermissionsGuard(reflector).canActivate(context(["users.read"]))).toThrow(ForbiddenException);
    }
  });
  it("pages the target's active admin sessions and selects only useful metadata", async () => {
    const {controller,session} = setup();
    const rows = Array.from({length:21}, (_, i) => ({id: "row"+i}));
    session.findMany.mockResolvedValue(rows);
    expect(await controller.list(actor,"fixture-user","last-seen")).toEqual({items:rows.slice(0,20),nextCursor:"row19"});
    expect(session.findMany).toHaveBeenCalledWith({
      where:{userId:"fixture-user",realm:"admin",revokedAt:null,expiresAt:{gt:expect.any(Date)},id:{not:"current",lt:"last-seen"}},
      orderBy:{id:"desc"},take:21,select:{id:true,createdAt:true,lastUsedAt:true,expiresAt:true}
    });
  });
  it("also requires user-read access before querying or revoking", async () => {
    const {controller,session} = setup();
    const limited = {...actor,permissions:["users.sessions.revoke"]};
    await expect(controller.list(limited,"fixture-user")).rejects.toBeInstanceOf(ForbiddenException);
    await expect(controller.revoke(limited,"fixture-user","session")).rejects.toBeInstanceOf(ForbiddenException);
    expect(session.findMany).not.toHaveBeenCalled();
    expect(session.updateMany).not.toHaveBeenCalled();
  });
  it("audits only a successful update of the selected session", async () => {
    const {controller,session,auditLog} = setup();
    session.updateMany.mockResolvedValueOnce({count:1}).mockResolvedValueOnce({count:0});
    expect(await controller.revoke(actor,"fixture-user","chosen")).toEqual({ok:true});
    expect(session.updateMany).toHaveBeenCalledWith({
      where:{userId:"fixture-user",id:"chosen",realm:"admin",revokedAt:null,expiresAt:{gt:expect.any(Date)}},
      data:{revokedAt:expect.any(Date)}
    });
    await expect(controller.revoke(actor,"fixture-user","chosen")).rejects.toBeInstanceOf(NotFoundException);
    expect(auditLog.create).toHaveBeenCalledExactlyOnceWith({
      data:{userId:"operator",action:"session.revoke",resource:"users",resourceId:"fixture-user",after:{sessionId:"chosen",realm:"admin"}}
    });
  });
});
