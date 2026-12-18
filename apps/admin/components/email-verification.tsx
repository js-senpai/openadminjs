"use client";
import { useEffect, useRef, useState } from "react";

export function EmailVerification() {
  const token = useRef("");
  const initialized = useRef(false);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;
    const url = new URL(window.location.href);
    const tokens = url.searchParams.getAll("token");
    token.current = tokens.length === 1 ? tokens[0] ?? "" : "";
    url.searchParams.delete("token");
    history.replaceState(history.state, "", url.pathname + url.search + url.hash);
    setReady(true);
  }, []);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const email = new FormData(event.currentTarget).get("email");
    const verifying = Boolean(token.current);
    setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/auth/email/" + (verifying ? "verify" : "request"), {
        method: "POST", headers: { "content-type": "application/json" }, cache: "no-store",
        body: JSON.stringify(verifying ? { token: token.current } : { email })
      });
      if (!response.ok) throw Error();
      token.current = "";
      setMessage(verifying ? "Email verified. You can sign in." : "If verification is pending, a new link will be sent.");
    } catch { setMessage("Verification could not be completed. Check the link or request a new one."); }
    finally { setBusy(false); }
  }
  return <main className="oc-login"><section className="oc-login-panel"><div className="oc-login-form space-y-4">
    <h1 className="text-2xl font-semibold">Verify email</h1>
    {message && <p role="status">{message}</p>}
    {ready && <form onSubmit={submit} className="space-y-3">
      {!token.current && <label>Email address<input className="input-base" name="email" type="email" required maxLength={320} /></label>}
      <button className="btn-primary" disabled={busy}>{token.current ? "Confirm email" : "Request verification link"}</button>
    </form>}
    <a href="/login" className="underline">Back to sign in</a>
  </div></section></main>;
}
