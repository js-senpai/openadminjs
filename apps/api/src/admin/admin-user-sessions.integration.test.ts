import { randomBytes, randomUUID } from "node:crypto";
import { Module, type INestApplication } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { NestFactory } from "@nestjs/core";
import { JwtService } from "@nestjs/jwt";
import { PrismaClient } from "@prisma/client";
import { expect, it } from "vitest";
import { AuthController } from "../auth/auth.controller";
import { AuthService } from "../auth/auth.service";
import { EmailVerificationService } from "../mail/email-verification.service";
import { AuthGuard } from "../common/auth.guard";
import { PermissionsGuard } from "../common/permissions.guard";
import { PrismaService } from "../common/prisma.service";
import { AdminUserSessionsController } from "./admin-user-sessions.controller";

it.skipIf(process.env.OPENADMIN_SESSION_DB_TEST !== "1")("revokes only the chosen user's session through authenticated admin HTTP (disposable PostgreSQL)", async () => {
  if (!/^postgres(?:ql)?:\/\/openadminjs:openadminjs@localhost:5432\/openadminjs(?:\?|$)/.test(process.env.DATABASE_URL ?? "")) throw Error("Disposable CI PostgreSQL required");
  const db = new PrismaClient();
  const secret = randomBytes(32).toString("hex");
  const jwt = new JwtService({secret,signOptions:{expiresIn:"15m"}});
  const config = new ConfigService({JWT_SECRET:secret});
  const auth = new AuthService(db as unknown as PrismaService,jwt,config);
  let app: INestApplication | undefined;
  const roles: string[] = [];
  const users: string[] = [];
  try {
    @Module({
      controllers:[AuthController,AdminUserSessionsController],
      providers:[AuthGuard,PermissionsGuard,{provide:PrismaService,useValue:db},{provide:AuthService,useValue:auth},
        {provide:EmailVerificationService,useValue:{}},
        {provide:JwtService,useValue:jwt},{provide:ConfigService,useValue:config}]
    })
    class FixtureModule {}
    app = await NestFactory.create(FixtureModule,{logger:false});
    await app.listen(0,"127.0.0.1");
    const origin=await app.getUrl();
    const request = (path:string,token:string,method="GET") => fetch(origin+path,{method,headers:{authorization:"Bearer "+token}});
    const role = async (realm:string,slugs:string[]) => {
      const permissions = await Promise.all(slugs.map(name=>db.permission.upsert({where:{name},update:{},create:{name,label:name}})));
      const row = await db.role.create({data:{name:"session-fixture-"+randomUUID(),label:"Fixture",realm,permissions:{create:permissions.map(({id})=>({permissionId:id}))}}});
      roles.push(row.id);
      return row.id;
    };
    const account = async (...assigned: string[]) => {
      const row=await db.user.create({data:{email:randomUUID()+"@example.test",passwordHash:"not-a-login-hash",roles:{create:assigned.map(roleId=>({roleId}))}}});
      users.push(row.id);
      return row.id;
    };
    const adminRole=await role("admin",["users.read","users.sessions.revoke"]);
    const readonlyRole=await role("admin",["users.read"]);
    const publicRole=await role("public",["users.read","users.sessions.revoke"]);
    const operator=await account(adminRole);
    const target=await account(readonlyRole,publicRole);
    const actor=await auth.issueSession(operator,"admin");
    const selected=await auth.issueSession(target,"admin");
    const independent=await auth.issueSession(target,"admin");
    const storefront=await auth.issueSession(target,"public");
    const selectedId=(jwt.decode(selected.accessToken) as { sid:string }).sid;
    const path="/admin/users/"+target+"/sessions";
    expect((await request(path,independent.accessToken)).status).toBe(403);
    expect((await request(path,storefront.accessToken)).status).toBe(403);
    const listing=await request(path,actor.accessToken);
    expect(listing.status).toBe(200);
    const result = await listing.json() as {items:Array<{id:string}>;nextCursor:string|null};
    expect(result.nextCursor).toBeNull();
    expect(result.items).toHaveLength(2);
    expect(result.items.map(row=>row.id)).toContain(selectedId);
    for(const row of result.items) expect(Object.keys(row).sort()).toEqual(["createdAt","expiresAt","id","lastUsedAt"]);
    expect((await request("/auth/me",selected.accessToken)).status).toBe(200);
    const updates=await Promise.all(Array.from({length:2},()=>request(path+"/"+selectedId,actor.accessToken,"DELETE")));
    expect(updates.map(response=>response.status).sort()).toEqual([200,404]);
    expect((await request("/auth/me",selected.accessToken)).status).toBe(401);
    await expect(auth.refresh(selected.refreshToken,"admin")).rejects.toMatchObject({status:401});
    expect((await request("/auth/me",independent.accessToken)).status).toBe(200);
    expect((await request("/auth/me",storefront.accessToken)).status).toBe(200);
    const audit = await db.auditLog.findMany({where:{userId:operator,action:"session.revoke",resourceId:target}});
    expect(audit).toHaveLength(1);
    expect(audit[0]?.after).toEqual({sessionId:selectedId,realm:"admin"});
  } finally {
    try {
      await app?.close();
      if(users.length) {
        await db.auditLog.deleteMany({where:{userId:{in:users}}});
        await db.user.deleteMany({where:{id:{in:users}}});
      }
      if(roles.length) await db.role.deleteMany({where:{id:{in:roles}}});
    } finally { await db.$disconnect(); }
  }
},30000);
