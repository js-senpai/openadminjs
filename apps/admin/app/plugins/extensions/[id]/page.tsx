"use client";
import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { AppShell } from "../../../../components/app-shell";
import { api } from "../../../../lib/api";

type Extension = { plugin: string; id: string; title: string; kind: string; route?: string; routeError?: string; description?: string; method: string };
export default function PluginExtensionPage() {
  const { id } = useParams<{ id: string }>();
  const [entries, setEntries] = useState<Extension[] | null>(null);
  const [error, setError] = useState("");
  const [payload, setPayload] = useState("{}");
  const [result, setResult] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    setEntries(null); setError(""); setResult("");
    api<Extension[]>("/admin/plugins/extensions", { signal: controller.signal }).then(setEntries)
      .catch(() => { if (!controller.signal.aborted) setError("Unable to load plugin extensions."); });
    return () => controller.abort();
  }, [id]);
  const entry = entries?.find(item => item.id === id);
  async function execute(event: React.FormEvent) {
    event.preventDefault();
    if (!entry || busy || !/^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(entry.plugin) ||
        !entry.route || !/^\/(?:[A-Za-z0-9_-]+(?:\/[A-Za-z0-9_-]+)*)?$/.test(entry.route)) return;
    if (entry.method !== "GET" && !window.confirm("Run this plugin action?")) return;
    setBusy(true); setError(""); setResult("");
    try {
      const data: unknown = JSON.parse(payload);
      const response = await api<unknown>("/plugins/runtime/" + entry.plugin + (entry.route === "/" ? "" : entry.route), {
        method: entry.method, ...(entry.method === "GET" ? {} : { body: JSON.stringify(data) })
      });
      setResult(JSON.stringify(response, null, 2));
    } catch (err) { setError(err instanceof Error ? err.message : "Action failed."); }
    finally { setBusy(false); }
  }
  return <AppShell><main className="space-y-4">
    {error && <p role="alert">{error}</p>}
    {!entries && !error && <p role="status">Loading extension…</p>}
    {entries && !entry && <p>Extension unavailable.</p>}
    {entry && <><h1 className="text-2xl font-semibold">{entry.title}</h1>
      {entry.description && <p>{entry.description}</p>}
      {entry.kind === "action" && entry.routeError && <p role="alert">{entry.routeError} Configure a top-level route beginning with `/`.</p>}
      {entry.kind === "action" && <form onSubmit={execute} className="space-y-3">
        {entry.method !== "GET" && <label>JSON input<textarea className="input-base block w-full" value={payload} maxLength={16384} onChange={event => setPayload(event.target.value)} /></label>}
        <button className="btn-primary" disabled={busy || !entry.route || Boolean(entry.routeError)}>{busy ? "Running…" : "Run action"}</button>
      </form>}
      {result && <pre className="overflow-auto" role="status">{result}</pre>}
      {entry.kind === "page" && <ul className="space-y-2">{entries?.filter(item => item.plugin === entry.plugin && item.kind === "action").map(item =>
        <li key={item.id}><Link className="underline" href={"/plugins/extensions/" + item.id}>{item.title}</Link></li>)}</ul>}
    </>}
  </main></AppShell>;
}
