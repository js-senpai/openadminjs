"use client";
import React, { useContext, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useUiText } from "../lib/ui-text";
import { api } from "../lib/api";
import { ResourceAccessContext } from "./resource-access-context";

export function PublicUserCreate() {
  const { grants } = useContext(ResourceAccessContext);
  return grants?.includes("*") || grants?.includes("users.manage_public") ? <CreateForm /> : null;
}
function CreateForm() {
  const router = useRouter();
  const t = useUiText();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const lock = useRef(false);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lock.current) return;
    const form = event.currentTarget;
    const values = new FormData(form);
    lock.current = true; setBusy(true); setError("");
    try {
      const created = await api<{ id: string }>("/admin/users/public", { method: "POST", body: JSON.stringify({
        email: values.get("email"), password: values.get("password"),
        requireEmailVerification: values.get("verify") === "on",
        ...(values.get("name") ? { name: values.get("name") } : {})
      }) });
      form.reset();
      router.push("/resources/users/" + encodeURIComponent(created.id));
      router.refresh();
    } catch (err) { setError(err instanceof Error ? err.message : "Could not create account."); }
    finally { lock.current = false; setBusy(false); }
  }
  return <section className="card space-y-3 p-5">
    <button type="button" className="btn-secondary" onClick={() => setOpen(value => !value)}>{open ? t("Close", "Закрыть") : t("Create public account", "Создать публичный аккаунт")}</button>
    {open && <form onSubmit={submit} className="grid gap-3">
      <label>{t("Email", "Эл. почта")}<input className="input-base" name="email" type="email" required maxLength={320} disabled={busy} /></label>
      <label>{t("Name", "Имя")}<input className="input-base" name="name" maxLength={120} disabled={busy} /></label>
      <label>{t("Initial password", "Начальный пароль")}<input className="input-base" name="password" type="password" autoComplete="new-password" required minLength={8} maxLength={72} disabled={busy} /></label>
      <label className="flex items-center gap-2"><input type="checkbox" name="verify" disabled={busy} />{t("Require email verification", "Требовать подтверждение почты")}</label>
      {error && <p role="alert">{error}</p>}
      <button type="submit" className="btn-primary" disabled={busy}>{t("Create account", "Создать аккаунт")}</button>
    </form>}
  </section>;
}
