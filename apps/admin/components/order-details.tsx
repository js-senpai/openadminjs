"use client";
import React, { useEffect, useRef, useState } from "react";
import { useUiText } from "../lib/ui-text";
import { api } from "../lib/api";

type Item = { id: string; name: string; price: number; quantity: number };
type Transaction = { id: string; provider: string; status: string; amount: number; currency: string };
type Details = { status: string; currency: string; items: Item[]; itemsTruncated?: boolean; transactions?: Transaction[]; transactionsTruncated?: boolean };
export function OrderDetails({ id, canRefund }: { id: string; canRefund: boolean }) {
  const t = useUiText();
  const [details, setDetails] = useState<Details | null>(null);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const path = "/admin/orders/" + encodeURIComponent(id) + "/details";
  useEffect(() => {
    const controller = new AbortController();
    setDetails(null); setError("");
    api<Details>(path, { signal: controller.signal }).then(value => { if (!controller.signal.aborted) setDetails(value); })
      .catch(err => { if (!controller.signal.aborted) setError(err instanceof Error ? err.message : "Unable to load order"); });
    return () => controller.abort();
  }, [path, revision]);
  async function refund() {
    if (busyRef.current || !window.confirm(t("Request a full refund for this order?", "Запросить полный возврат по заказу?"))) return;
    busyRef.current = true; setBusy(true); setError("");
    try {
      await api("/admin/resources/orders/" + encodeURIComponent(id) + "/refund", { method: "POST" });
      setRevision(n => n + 1);
    } catch (err) { setError(err instanceof Error ? err.message : "Refund request failed. Check the order before retrying."); }
    finally { busyRef.current = false; setBusy(false); }
  }
  return <section className="card space-y-3 p-5">
    <h2 className="font-semibold">{t('Order items', 'Позиции заказа')}</h2>
    {error && <p role="alert">{error} <button className="btn-ghost" onClick={() => setRevision(n => n + 1)}>{t('Retry', 'Повторить')}</button></p>}
    {!details && !error && <p role="status">{t('Loading order details…', 'Загрузка заказа…')}</p>}
    {details && <>
      {details.items.length ? <ul>{details.items.map(item => <li key={item.id}>{item.name} · {item.quantity} × {item.price} {details.currency} (minor units)</li>)}</ul> : <p>{t('No items.', 'Нет позиций.')}</p>}
      {details.itemsTruncated && <p>{t('Additional items are not shown.', 'Остальные позиции не показаны.')}</p>}
      {details.transactions && <><h3 className="font-semibold">{t('Transactions', 'Транзакции')}</h3><ul>{details.transactions.map(tx => <li key={tx.id}>{tx.provider} · {tx.status} · {tx.amount} {tx.currency} (minor units)</li>)}</ul>{details.transactionsTruncated && <p>{t('Additional transactions are not shown.', 'Остальные транзакции не показаны.')}</p>}</>}
      {canRefund && details.status === "paid" && <button type="button" className="btn-secondary" disabled={busy} onClick={() => void refund()}>{t('Request refund', 'Запросить возврат')}</button>}
    </>}
  </section>;
}
