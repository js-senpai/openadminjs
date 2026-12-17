"use client";
import React, { useEffect, useRef, useState } from "react";

const UNAVAILABLE = "Password recovery is temporarily unavailable. Please try again.";
const MIN_PASSWORD_LENGTH = 8;
type Mode = "forgot" | "reset";

export function PasswordRecovery({ mode }: { mode: Mode }) {
  const reset = mode === "reset";
  const token = useRef("");
  const initialized = useRef(false);
  const pending = useRef(false);
  const [ready, setReady] = useState(!reset);
  const [loading, setLoading] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [invalidLink, setInvalidLink] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!reset || initialized.current) return;
    initialized.current = true;
    const url = new URL(window.location.href);
    const values = url.searchParams.getAll("token");
    token.current = values.length === 1 ? values[0] ?? "" : "";
    if (values.length > 0) {
      url.searchParams.delete("token");
      history.replaceState(history.state, "", url.pathname + url.search + url.hash);
    }
    setInvalidLink(!token.current.trim());
    setReady(true);
  }, [reset]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending.current || completed || invalidLink) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    const password = String(fields.get("password") ?? "");
    setError("");
    if (reset && Array.from(password).length < MIN_PASSWORD_LENGTH) {
      setError("Use at least 8 characters.");
      return;
    }
    if (reset && password !== fields.get("confirmation")) {
      setError("The passwords do not match.");
      return;
    }
    pending.current = true;
    setLoading(true);
    try {
      const response = await fetch(`/api/auth/password/${mode}`, {
        method: "POST", credentials: "same-origin", cache: "no-store",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(reset ? { token: token.current, password } : { email: fields.get("email") })
      });
      if (response.status === 429) setError("Too many requests. Please try again later.");
      else if (response.status === 400) {
        setError(reset ? "This link is invalid or expired. Request a new link to try again." : "Enter a valid email address.");
      } else if (!response.ok) setError(UNAVAILABLE);
      else {
        const data: unknown = await response.json();
        if (!data || typeof data !== "object" || !("ok" in data) || data.ok !== true) setError(UNAVAILABLE);
        else {
          form.reset();
          token.current = "";
          setCompleted(true);
        }
      }
    } catch {
      setError(UNAVAILABLE);
    } finally {
      if (reset) form.reset();
      pending.current = false;
      setLoading(false);
    }
  }

  return <main className="oc-login">
    <section className="oc-login-panel col-span-full"><div className="oc-login-form">
      <p className="oc-kicker oc-kicker-dark"><span/> ACCOUNT RECOVERY</p>
      <h1 className="text-2xl font-semibold">{reset ? "Reset your password" : "Forgot your password?"}</h1>
      {completed && <p role="status" className="oc-login-subtitle">{reset
        ? "Password updated. You can sign in with your new password."
        : "If an account exists for that address, you’ll receive an email with reset instructions."}</p>}
      {invalidLink && <p role="alert" className="oc-login-subtitle">This link is missing or incomplete.</p>}
      {!completed && !invalidLink && ready &&
        <form method="post" action={`/api/auth/password/${mode}`} onSubmit={submit} aria-busy={loading} className="space-y-5">
          {reset ? <>
            <label className="block space-y-2"><span className="block text-sm font-semibold">New password</span><input name="password" type="password" autoComplete="new-password" minLength={MIN_PASSWORD_LENGTH} maxLength={4096} required disabled={loading} className="input-base w-full"/></label>
            <label className="block space-y-2"><span className="block text-sm font-semibold">Confirm new password</span><input name="confirmation" type="password" autoComplete="new-password" minLength={MIN_PASSWORD_LENGTH} maxLength={4096} required disabled={loading} className="input-base w-full"/></label>
          </> : <label className="block space-y-2"><span className="block text-sm font-semibold">Email address</span><input name="email" type="email" autoComplete="email" maxLength={320} required disabled={loading} className="input-base w-full"/></label>}
          {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          <button type="submit" disabled={loading} className="btn-primary w-full py-3">{loading ? "Please wait…" : reset ? "Update password" : "Send reset link"}</button>
        </form>}
      <div className="mt-5 flex flex-wrap gap-4 text-sm">
        <a href="/login" className="font-semibold underline">Back to sign in</a>
        {reset && !completed && <a href="/forgot-password" className="font-semibold underline">Request a new link</a>}
      </div>
    </div></section>
  </main>;
}
