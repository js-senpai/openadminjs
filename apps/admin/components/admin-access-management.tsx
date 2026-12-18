"use client";
import React, { useContext, useEffect, useRef, useState } from "react";
import { api } from "../lib/api";
import { useUiText } from "../lib/ui-text";
import { ResourceAccessContext } from "./resource-access-context";

type Role = { id: string; name: string; label: string; builtIn: boolean; assignable: boolean; permissions: string[] };
type Permission = { name: string; label: string };
type Account = { id: string; email: string; name: string | null; status: string; roles: { roleId: string }[] };
type RolesData = { roles: Role[]; permissions: Permission[] };
type AccountsPage = { users: Account[]; nextCursor: string | null };

export function AdminAccessManagement() {
  const { grants, loading } = useContext(ResourceAccessContext);
  const t = useUiText();
  const can = (permission: string) => Boolean(grants?.includes("*") || grants?.includes(permission));
  const manageRoles = can("roles.manage");
  const manageUsers = can("users.manage_admin");
  const allowed = manageRoles || manageUsers || can("roles.read");
  const [data, setData] = useState<RolesData | null>(null);
  const [users, setUsers] = useState<Account[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [roleId, setRoleId] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  useEffect(() => {
    if (!allowed) return;
    const controller = new AbortController();
    setData(null);
    Promise.all([
      api<RolesData>("/admin/access/roles", { signal: controller.signal }),
      manageUsers ? api<AccountsPage>("/admin/access/users", { signal: controller.signal }) : Promise.resolve({ users: [], nextCursor: null })
    ]).then(([roles, accounts]) => {
      if (!controller.signal.aborted) { setData(roles); setUsers(accounts.users); setNextCursor(accounts.nextCursor); }
    }).catch(err => {
      if (!controller.signal.aborted) setError(err instanceof Error ? err.message : "Could not load access settings.");
    });
    return () => controller.abort();
  }, [allowed, manageUsers, revision]);

  async function mutate(path: string, method: string, body?: unknown) {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError(""); setNotice("");
    try {
      await api(path, { method, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
      setRoleId(null); setUserId(null); setNotice(t("Access saved.", "Доступ сохранён."));
      setRevision(n => n + 1);
    } catch (err) { setError(err instanceof Error ? err.message : "Access update failed."); }
    finally { lock.current = false; setBusy(false); }
  }
  function saveRole(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void mutate("/admin/access/roles" + (roleId ? "/" + encodeURIComponent(roleId) : ""), roleId ? "PATCH" : "POST", {
      ...(roleId ? {} : { name: form.get("name") }), label: form.get("label"), permissions: form.getAll("permissions")
    });
  }
  function saveUser(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void mutate("/admin/access/users" + (userId ? "/" + encodeURIComponent(userId) : ""), userId ? "PATCH" : "POST", {
      roleIds: form.getAll("roles"),
      ...(userId ? { status: form.get("status") } : { email: form.get("email"), name: form.get("name"), password: form.get("password") })
    });
  }
  async function loadMore() {
    if (!nextCursor || lock.current) return;
    lock.current = true; setBusy(true); setError("");
    try {
      const page = await api<AccountsPage>("/admin/access/users?after=" + encodeURIComponent(nextCursor));
      setUsers(previous => [...previous, ...page.users]); setNextCursor(page.nextCursor);
    } catch (err) { setError(err instanceof Error ? err.message : "Could not load administrators."); }
    finally { lock.current = false; setBusy(false); }
  }
  if (loading) return <p role="status">{t("Loading…", "Загрузка…")}</p>;
  if (!allowed) return <p role="alert">{t("Access denied.", "Доступ запрещён.")}</p>;
  const role = data?.roles.find(item => item.id === roleId);
  const user = users.find(item => item.id === userId);
  return <div className="mx-auto max-w-4xl space-y-5">
    <h1 className="text-2xl font-bold">{t("Access management", "Управление доступом")}</h1>
    {error && <p role="alert">{error} <button className="btn-secondary" onClick={() => { setError(""); setRevision(n => n + 1); }}>{t("Reload", "Обновить")}</button></p>}
    {notice && <p role="status">{notice}</p>}
    {!data && !error && <p role="status">{t("Loading…", "Загрузка…")}</p>}
    {data && <>
      <section className="card space-y-3 p-5">
        <h2 className="font-semibold">{t("Roles", "Роли")}</h2>
        <ul className="space-y-2">{data.roles.map(item => <li key={item.id}>
          <strong>{item.label}</strong> ({item.name}) · {item.permissions.join(", ")}
          {item.builtIn && <span> · {t("Built in", "Встроенная")}</span>}
          {manageRoles && !item.builtIn && item.assignable && <span className="ml-2">
            <button className="btn-secondary" disabled={busy} onClick={() => setRoleId(item.id)}>{t("Edit role", "Изменить роль")}</button>
            <button className="btn-secondary" disabled={busy} onClick={() => {
              if (window.confirm(t("Delete this role? It must be unassigned.", "Удалить роль? Она не должна быть назначена."))) void mutate("/admin/access/roles/" + encodeURIComponent(item.id), "DELETE");
            }}>{t("Delete role", "Удалить роль")}</button>
          </span>}
        </li>)}</ul>
        {manageRoles && <form key={roleId ?? "new-role"} onSubmit={saveRole} className="grid gap-3">
          <label>{t("Role name", "Имя роли")}<input className="input-base" name="name" required pattern="[a-z][a-z0-9_-]{1,63}" defaultValue={role?.name ?? ""} disabled={Boolean(role)} /></label>
          <label>{t("Role label", "Название роли")}<input className="input-base" name="label" required maxLength={120} defaultValue={role?.label ?? ""} /></label>
          <fieldset><legend>{t("Permissions", "Разрешения")}</legend>
            <div className="grid gap-2 sm:grid-cols-2">{data.permissions.map(p => <label key={p.name} className="flex gap-2">
              <input type="checkbox" name="permissions" value={p.name} defaultChecked={role?.permissions.includes(p.name)} />{p.label} ({p.name})
            </label>)}</div>
          </fieldset>
          <button className="btn-primary" disabled={busy}>{roleId ? t("Save role", "Сохранить роль") : t("Create role", "Создать роль")}</button>
          {roleId && <button type="button" className="btn-secondary" onClick={() => setRoleId(null)}>{t("Cancel", "Отмена")}</button>}
        </form>}
      </section>
      {manageUsers && <section className="card space-y-3 p-5">
        <h2 className="font-semibold">{t("Administrators", "Администраторы")}</h2>
        <ul className="space-y-2">{users.map(item => <li key={item.id}>{item.email} · {item.status}{" "}
          <button className="btn-secondary" disabled={busy} onClick={() => setUserId(item.id)}>{t("Edit access", "Изменить доступ")}</button>
        </li>)}</ul>
        {nextCursor && <button type="button" className="btn-secondary" disabled={busy} onClick={() => void loadMore()}>{t("Load more", "Загрузить ещё")}</button>}
        <form key={userId ?? "new-user"} onSubmit={saveUser} className="grid gap-3">
          {!user && <>
            <label>{t("Email", "Эл. почта")}<input className="input-base" name="email" type="email" required maxLength={320} /></label>
            <label>{t("Name", "Имя")}<input className="input-base" name="name" maxLength={120} /></label>
            <label>{t("Initial password", "Начальный пароль")}<input className="input-base" name="password" type="password" required minLength={8} maxLength={72} autoComplete="new-password" /></label>
          </>}
          <fieldset><legend>{t("Admin roles", "Роли администратора")}</legend>
            {data.roles.map(item => <label key={item.id} className="flex gap-2">
              <input type="checkbox" name="roles" value={item.id} defaultChecked={user?.roles.some(r => r.roleId === item.id)} disabled={!item.assignable} />{item.label}
            </label>)}
          </fieldset>
          {user && <label>{t("Status", "Статус")}<select name="status" className="input-base" defaultValue={user.status}>
            <option value="active">{t("Active", "Активен")}</option><option value="blocked">{t("Blocked", "Заблокирован")}</option>
          </select></label>}
          <button className="btn-primary" disabled={busy}>{userId ? t("Save access", "Сохранить доступ") : t("Create administrator", "Создать администратора")}</button>
          {userId && <button type="button" className="btn-secondary" onClick={() => setUserId(null)}>{t("Cancel", "Отмена")}</button>}
        </form>
      </section>}
    </>}
  </div>;
}
