"use client";

import React, { useState } from "react";
import { api } from "../lib/api";

export function PublicFileUrl({ id }: { id: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function copyUrl() {
    setError(null);
    try {
      const result = await api<{ url: string }>(`/admin/resources/files/${encodeURIComponent(id)}/public-url`);
      setUrl(result.url);
      try { await navigator.clipboard?.writeText(result.url); } catch { /* The URL remains visible for manual copying. */ }
    } catch (reason) {
      setUrl(null);
      setError(reason instanceof Error ? reason.message : "Could not load public image URL.");
    }
  }

  return <div className="space-y-1">
    <button type="button" className="btn-secondary" onClick={() => void copyUrl()}>Copy public image URL</button>
    {url && <p className="break-all text-xs text-slate-500" role="status">{url}</p>}
    {error && <p className="text-xs text-red-600" role="alert">{error}</p>}
  </div>;
}
