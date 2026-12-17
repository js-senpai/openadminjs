"use client";

import React, { useContext, useEffect, useId, useRef, useState } from "react";
import { ApiError, api } from "../lib/api";
import { getUiLocale } from "../lib/locale";
import { ResourceAccessContext } from "./resource-access-context";

type Session = { id: string; createdAt: string; lastUsedAt: string; expiresAt: string };
type SessionPage = {items: Session[]; nextCursor: string | null};
const strings = {
  en: {
    title: "Active admin sessions",
    intro: "End a single session without signing the user out elsewhere. Your current session is not listed.",
    loading: "Loading sessions…", empty: "No other active admin sessions.", loadError: "Could not load sessions.",
    created: "Signed in", activity: "Last activity", expires: "Expires", revoke: "Revoke session",
    confirm: "Confirm revocation", cancel: "Cancel", confirmText: "This session will be signed out.",
    more: "Load more", retry: "Retry", done: "Session revoked.", ended: "That session is no longer active.",
    error: "Could not revoke the session. Refresh the list before retrying.",
  },
  ru: {
    title: "Активные сессии админ-панели",
    intro: "Завершите одну сессию, не отключая другие. Ваша текущая сессия не отображается.",
    loading: "Загрузка сессий…", empty: "Других активных сессий нет.", loadError: "Не удалось загрузить сессии.",
    created: "Вход", activity: "Последняя активность", expires: "Истекает", revoke: "Завершить сессию",
    confirm: "Подтвердить завершение", cancel: "Отмена", confirmText: "В этой сессии потребуется войти снова.",
    more: "Показать ещё", retry: "Повторить", done: "Сессия завершена.", ended: "Эта сессия больше не активна.",
    error: "Не удалось завершить сессию. Обновите список перед повторной попыткой.",
  }
};

export function AdminUserSessions({ userId }: {userId: string}) {
  const {grants, loading} = useContext(ResourceAccessContext);
  const canManage = grants?.includes("*") || (grants?.includes("users.read") && grants?.includes("users.sessions.revoke"));
  return !loading && canManage ? <SessionList key={userId} userId={userId} /> : null;
}

function SessionList({userId}: {userId: string}) {
  const locale = getUiLocale();
  const t = strings[locale.startsWith("ru") ? "ru" : "en"];
  const heading = useId();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const previousTrigger = useRef<HTMLButtonElement>(null);
  const cancelButton = useRef<HTMLButtonElement>(null);
  const revokeBusy = useRef(false);
  const [sessions,setSessions] = useState<SessionPage | null>(null);
  const [loading,setLoading] = useState(true);
  const [refresh,setRefresh] = useState(0);
  const [selected,setSelected] = useState<string | null>(null);
  const [revoking,setRevoking] = useState(false);
  const [loadError,setLoadError] = useState(false);
  const [result,setResult] = useState<"done" | "ended" | "error" | null>(null);
  const path = "/admin/users/" + encodeURIComponent(userId) + "/sessions";
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setLoadError(false);
    api<SessionPage>(path, {signal:controller.signal})
      .then(data => { if (!controller.signal.aborted) setSessions(data); })
      .catch(() => { if (!controller.signal.aborted) setLoadError(true); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [path,refresh]);

  useEffect(() => { if (selected) cancelButton.current?.focus(); }, [selected]);

  async function loadMore() {
    if (!sessions?.nextCursor || loading || revokeBusy.current) return;
    setLoading(true);
    setLoadError(false);
    try {
      const page = await api<SessionPage>(path + "?cursor=" + encodeURIComponent(sessions.nextCursor));
      setSessions({items:[...sessions.items, ...page.items],nextCursor:page.nextCursor});
    } catch { setLoadError(true); }
    finally { setLoading(false); }
  }

  async function revoke(id: string) {
    if (revokeBusy.current) return;
    revokeBusy.current = true;
    setRevoking(true);
    setResult(null);
    try {
      await api(path + "/" + encodeURIComponent(id), {method:"DELETE"});
      setResult("done");
    } catch (err) {
      setResult(err instanceof ApiError && err.status === 404 ? "ended" : "error");
    } finally {
      revokeBusy.current = false;
      setRevoking(false);
      setSelected(null);
      setSessions(null);
      setLoading(true);
      setRefresh(n => n + 1);
      headingRef.current?.focus();
    }
  }

  return (
    <section className="card space-y-3 p-5" aria-labelledby={heading}>
      <h2 ref={headingRef} id={heading} tabIndex={-1} className="font-semibold">{t.title}</h2>
      <p className="text-sm text-slate-500 dark:text-slate-400">{t.intro}</p>
      {result && <p role={result === "error" ? "alert" : "status"} className="text-sm">{t[result]}</p>}
      {loadError && <p role="alert" className="text-sm">{t.loadError} <button type="button" className="btn-ghost" onClick={() => setRefresh(n=>n+1)}>{t.retry}</button></p>}
      {sessions?.items.length ? (
        <ul className="space-y-3">
          {sessions.items.map(session => (
            <li key={session.id} className="space-y-2 rounded-lg border border-slate-200 p-3 text-sm dark:border-slate-700">
              <span className="break-all font-mono text-xs">{session.id}</span>
              <dl className="flex flex-wrap gap-x-4 gap-y-2">
                {([["created","createdAt"],["activity","lastUsedAt"],["expires","expiresAt"]] as const).map(([label, field]) => (
                  <div key={field}><dt>{t[label]}</dt><dd><time dateTime={session[field]}>{new Date(session[field]).toLocaleString(locale)}</time></dd></div>
                ))}
              </dl>
              <button type="button" className="btn-ghost" hidden={selected === session.id}
                disabled={loading || (selected !== null && selected !== session.id)} onClick={event => {
                  previousTrigger.current = event.currentTarget;
                  setSelected(session.id);
                }}>{t.revoke}</button>
              {selected === session.id && (
                <div className="flex flex-wrap items-center gap-2">
                  <p>{t.confirmText}</p>
                  <button type="button" className="btn-ghost border-red-300 text-red-700 dark:border-red-800 dark:text-red-300" disabled={revoking} onClick={() => void revoke(session.id)}>{t.confirm}</button>
                  <button type="button" className="btn-ghost" ref={cancelButton} disabled={revoking} onClick={() => {
                    setSelected(null);
                    requestAnimationFrame(() => previousTrigger.current?.focus());
                  }}>{t.cancel}</button>
                </div>
              )}
            </li>
          ))}
        </ul>
      ) : sessions && !loading && !loadError ? <p className="text-sm">{t.empty}</p> : null}
      {loading && <p role="status" className="text-sm">{t.loading}</p>}
      {sessions?.nextCursor && <button type="button" className="btn-ghost" disabled={loading || selected !== null} onClick={() => void loadMore()}>{t.more}</button>}
    </section>
  );
}
