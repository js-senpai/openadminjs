"use client";

import React, { useEffect, useRef, useState } from "react";
import { Bot, ArrowRight, Loader2 } from "lucide-react";
import { AppShell } from "../../components/app-shell";
import { api, ApiError } from "../../lib/api";

type Status = "loading" | "enabled" | "disabled" | "unavailable";

export default function Assistant() {
  const [status, setStatus] = useState<Status>("loading");
  const [retry, setRetry] = useState(0);
  const [message, setMessage] = useState("");
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const current = useRef<AbortController | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void api<{ enabled: boolean }>("/admin/ai/status", { signal: controller.signal })
      .then(result => {
        if (!controller.signal.aborted) setStatus(result.enabled ? "enabled" : "disabled");
      })
      .catch(() => {
        if (!controller.signal.aborted) setStatus("unavailable");
      });
    return () => controller.abort();
  }, [retry]);

  useEffect(() => () => current.current?.abort(), []);

  async function send(event: React.FormEvent) {
    event.preventDefault();
    if (status !== "enabled" || current.current || !message.trim()) return;
    const controller = new AbortController();
    current.current = controller;
    setBusy(true);
    setError("");
    setReply("");
    try {
      const result = await api<{ reply: string }>("/admin/ai/chat", {
        method: "POST", body: JSON.stringify({ message }), signal: controller.signal,
      });
      if (!controller.signal.aborted) setReply(result.reply);
    } catch (failure) {
      if (controller.signal.aborted) return;
      setError(failure instanceof ApiError && [502, 503, 504].includes(failure.status)
        ? "The model provider is unavailable. Try again in a moment."
        : failure instanceof Error ? failure.message : "Request failed");
    } finally {
      if (current.current === controller) current.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  return <AppShell>
    <h1>Workspace assistant</h1>
    <p className="mt-2 text-sm text-slate-500">Read-only documentation assistant. Does not query your database or perform actions.</p>
    <div className="card mt-6 max-w-3xl p-6">
      <div className="mb-4 flex items-center gap-2 font-semibold"><Bot size={20} aria-hidden="true" /> Open Core assistant</div>
      {status === "loading" && <p role="status">Loading…</p>}
      {status === "disabled" && <p>Not enabled for this deployment or account.</p>}
      {status === "unavailable" && <div role="alert">
        <p>Unable to load assistant status.</p>
        <button type="button" className="btn-secondary mt-2" onClick={() => {
          setStatus("loading");
          setRetry(value => value + 1);
        }}>Retry</button>
      </div>}
      {status === "enabled" && <form onSubmit={send} className="space-y-4" aria-busy={busy}>
        <label className="block">Your question
          <textarea required maxLength={8000} className="input-base mt-2 min-h-32" value={message} readOnly={busy}
            onChange={event => setMessage(event.target.value)} />
        </label>
        <p className="text-xs text-slate-500">Your message is sent to the configured model provider, which may be external. Do not enter passwords or sensitive data.</p>
        <button className="btn-primary" disabled={busy || !message.trim()}>
          {busy ? <Loader2 className="animate-spin" size={16} aria-hidden="true" /> : <ArrowRight size={16} aria-hidden="true" />} Ask
        </button>
        {busy && <p role="status">Waiting for the model…</p>}
      </form>}
      {error && <p role="alert" className="mt-4 text-red-700">{error}</p>}
      {reply && <div aria-live="polite" className="mt-6 whitespace-pre-wrap border-t border-slate-200 pt-4 text-sm leading-7">{reply}</div>}
    </div>
  </AppShell>;
}
