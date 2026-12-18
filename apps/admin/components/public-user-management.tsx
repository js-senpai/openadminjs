"use client";
import React, { useEffect, useRef, useState } from "react";
import { useUiText } from "../lib/ui-text";
import { ApiError, api } from "../lib/api";

export function PublicUserManagement({ id }: { id: string }) {
  const t = useUiText();
  const [status, setStatus] = useState<string | null>(null);
  const [canDelete, setCanDelete] = useState(false);
  const [deleted, setDeleted] = useState(false);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const path = "/admin/users/" + encodeURIComponent(id) + "/management";
  useEffect(() => {
    const controller = new AbortController();
    api<{status: string | null; name?: string | null; canDelete?: boolean}>(path, {signal: controller.signal}).then(data => { if (!controller.signal.aborted) { setStatus(data.status); setName(data.name ?? ""); setCanDelete(data.canDelete === true); } })
      .catch(err => { if (!controller.signal.aborted && !(err instanceof ApiError && err.status === 404)) setError("Unable to load account management."); });
    return () => controller.abort();
  }, [path]);
  async function deleteAccount() {
    if (lock.current || !canDelete || status !== "blocked" || !window.confirm(t("Permanently delete this account? Accounts with linked history cannot be deleted.", "Удалить аккаунт навсегда? Аккаунты со связанной историей удалить нельзя."))) return;
    lock.current = true; setBusy(true); setError(""); setNotice("");
    try { await api(path, { method: "DELETE" }); setDeleted(true); }
    catch (err) { setError(err instanceof Error ? err.message : "Account deletion failed. Reload before retrying."); }
    finally { lock.current = false; setBusy(false); }
  }
  async function change() {
    if (lock.current || !status) return;
    const next = status === "blocked" ? "active" : "blocked";
    if (!window.confirm(next === "blocked" ? t("Block this public account and revoke its sessions and tokens?", "Заблокировать аккаунт и завершить его сессии и токены?") : t("Restore this public account?", "Восстановить аккаунт?"))) return;
    lock.current = true; setBusy(true); setError(""); setNotice("");
    try { const result = await api<{status: string}>(path, { method: "PATCH", body: JSON.stringify({ status: next }) }); setStatus(result.status); }
    catch (err) { setError(err instanceof Error ? err.message : "Account update failed. Reload before retrying."); }
    finally { lock.current = false; setBusy(false); }
  }
  async function saveProfile(event: React.FormEvent<HTMLFormElement>, field: "name" | "password") {
    event.preventDefault();
    if (lock.current) return;
    const form = event.currentTarget;
    const value = new FormData(form).get(field);
    lock.current = true; setBusy(true); setError(""); setNotice("");
    try {
      await api(path, { method: "PATCH", body: JSON.stringify({ [field]: field === "name" ? value || null : value }) });
      if (field === "password") form.reset();
      setNotice(field === "password" ? "Password reset. Existing sessions were revoked." : "Name saved.");
    } catch (err) { setError(err instanceof Error ? err.message : "Account update failed."); }
    finally { lock.current = false; setBusy(false); }
  }
  if (deleted) return <section className="card space-y-3 p-5"><p role="status">{t("Account deleted.", "Аккаунт удалён.")}</p><a className="btn-secondary" href="/resources/users">{t("Back to users", "К пользователям")}</a></section>;
  if (!status && !error) return null;
  return <section className="card space-y-3 p-5"><h2 className="font-semibold">{t("Public account access", "Доступ к публичному аккаунту")}</h2>
    {error && <p role="alert">{error}</p>}
    {notice && <p role="status">{notice}</p>}
    {status && <form className="flex flex-wrap items-end gap-2" onSubmit={event => void saveProfile(event, "name")}>
      <label>{t("Name", "Имя")}<input className="input-base" name="name" value={name} onChange={event => setName(event.target.value)} maxLength={120} disabled={busy} /></label>
      <button className="btn-secondary" disabled={busy}>{t("Save name", "Сохранить имя")}</button>
    </form>}
    {status && <form className="flex flex-wrap items-end gap-2" onSubmit={event => void saveProfile(event, "password")}>
      <label>{t("New password", "Новый пароль")}<input className="input-base" name="password" type="password" autoComplete="new-password" minLength={8} maxLength={72} required disabled={busy} /></label>
      <button className="btn-secondary" disabled={busy}>{t("Reset password", "Сбросить пароль")}</button>
    </form>}
    {(status === "active" || status === "blocked") && <button type="button" className="btn-secondary" disabled={busy} onClick={() => void change()}>{status === "blocked" ? t("Restore account", "Восстановить аккаунт") : t("Block account", "Заблокировать аккаунт")}</button>}
    {canDelete && status === "blocked" && <button type="button" className="btn-secondary border-red-600 text-red-700 dark:text-red-400" disabled={busy} onClick={() => void deleteAccount()}>{t("Delete account", "Удалить аккаунт")}</button>}
  </section>;
}
