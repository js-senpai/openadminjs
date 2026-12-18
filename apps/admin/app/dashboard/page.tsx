"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "../../components/app-shell";
import { useUiText } from "../../lib/ui-text";
import { api } from "../../lib/api";

type Overview = { revenue?: { currency: string; amount: number }[]; metrics: Record<string, number | null>; recentActivity: { id: string; action: string; resource: string | null; createdAt: string }[] };
type DashboardWidget = { id: string; title: string; description?: string };
function getWidgetList(payload: unknown): DashboardWidget[] {
  if (!Array.isArray(payload)) throw new Error("Invalid widget list");
  const widgets = new Map<string, DashboardWidget>();
  for (const entry of payload.slice(0, 100)) {
    if (!entry || typeof entry.id !== "string" || typeof entry.title !== "string") continue;
    const id = entry.id.trim();
    const title = entry.title.trim();
    if (id && title && !widgets.has(id)) widgets.set(id, { id, title, description: typeof entry.config?.description === "string" ? entry.config.description : undefined });
  }
  return [...widgets.values()];
}

const cards = [
  { key: "usersTotal", label: "Users", href: "/resources/users" },
  { key: "postsTotal", label: "Posts", href: "/resources/posts" },
  { key: "publishedPosts", label: "Published posts", href: "/resources/posts" },
  { key: "filesTotal", label: "Files", href: "/files" },
  { key: "productsTotal", label: "Products", href: "/resources/products" },
  { key: "ordersTotal", label: "Orders in period", href: "/resources/orders" },
  { key: "paidOrders", label: "Paid orders in period", href: "/resources/orders" },
  { key: "pendingOrders", label: "Pending orders in period", href: "/resources/orders" }
] as const;

export default function DashboardPage() {
  const t = useUiText();
  const [data, setData] = useState<Overview | null>(null);
  const [error, setError] = useState("");
  const [period, setPeriod] = useState("30d");
  const [attempt, setAttempt] = useState(0);
  const [widgets, setWidgets] = useState<DashboardWidget[]>([]);
  const [widgetError, setWidgetError] = useState(false);
  const [widgetAttempt, setWidgetAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setWidgetError(false);
    api<unknown>("/admin/plugins/widgets", { signal: controller.signal })
      .then(getWidgetList)
      .then(result => { if (!controller.signal.aborted) setWidgets(result); })
      .catch(() => { if (!controller.signal.aborted) setWidgetError(true); });
    return () => controller.abort();
  }, [widgetAttempt]);
  useEffect(() => {
    let active = true;
    setData(null); setError("");
    api<Overview>("/admin/resources/overview?period=" + period)
      .then(result => { if (active) setData(result); })
      .catch(err => { if (active) setError(err instanceof Error ? err.message : "Unable to load overview"); });
    return () => { active = false; };
  }, [period, attempt]);
  return <AppShell>
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div><p className="text-xs font-semibold uppercase tracking-widest text-slate-500">OpenAdminJS / workspace</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight">{t("Overview", "Обзор")}</h1>
        <p className="mt-2 text-sm text-slate-500">{t("Live database totals and recent audit activity.", "Текущие показатели базы и последние события аудита.")}</p></div>
      <label className="text-sm">{t("Activity period", "Период")} <select className="ml-2 rounded-lg border bg-transparent p-2" value={period} onChange={e => setPeriod(e.target.value)}>
        <option value="7d">{t("7 days", "7 дней")}</option><option value="30d">{t("30 days", "30 дней")}</option><option value="90d">{t("90 days", "90 дней")}</option>
      </select></label>
    </div>
    {error ? <div role="alert" className="rounded-xl border p-5">{error}<button className="ml-3 underline" onClick={() => setAttempt(x => x + 1)}>{t("Retry", "Повторить")}</button></div> :
      !data ? <p role="status">{t("Loading overview…", "Загрузка обзора…")}</p> : <>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {cards.filter(card => data.metrics[card.key] != null).map(card =>
            <Link key={card.key} href={card.href} className="rounded-xl border border-slate-200 bg-white p-5 hover:border-lime-500 dark:border-slate-700 dark:bg-slate-900">
              <p className="text-sm text-slate-500">{t(card.label, ({ usersTotal: "Пользователи", postsTotal: "Записи", publishedPosts: "Опубликованные записи", filesTotal: "Файлы", productsTotal: "Товары", ordersTotal: "Заказы за период", paidOrders: "Оплаченные заказы за период", pendingOrders: "Ожидающие заказы за период" } as Record<string, string>)[card.key])}</p>
              <p className="mt-4 text-4xl font-semibold tabular-nums">{data.metrics[card.key]}</p>
            </Link>)}
        </div>
        {data.revenue?.length ? <section className="mt-6 rounded-xl border border-slate-200 p-5 dark:border-slate-700">
          <h2 className="font-semibold">{t("Paid order revenue in period", "Выручка оплаченных заказов за период")}</h2>
          <ul>{data.revenue.map(row => {
            let amount: string;
            try {
              const formatter = new Intl.NumberFormat(undefined, { style: "currency", currency: row.currency });
              const digits = formatter.resolvedOptions().maximumFractionDigits ?? 2;
              amount = formatter.format(row.amount / 10 ** digits);
            } catch { amount = row.amount + " " + row.currency + " (minor units)"; }
            return <li key={row.currency}>{amount}</li>;
          })}</ul>
        </section> : null}
        {(widgets.length > 0 || widgetError) && <section className="mt-8" aria-labelledby="dashboard-widgets-heading">
          <h2 id="dashboard-widgets-heading" className="mb-4 font-semibold">{t("Plugin widgets", "Виджеты плагинов")}</h2>
          {widgetError ? <div role="status" className="rounded-xl border p-5">
            {t("Widgets are temporarily unavailable.", "Виджеты временно недоступны.")}
            <button type="button" className="ml-3 underline" onClick={() => setWidgetAttempt(value => value + 1)}>{t("Retry widgets", "Повторить загрузку виджетов")}</button>
          </div> : <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {widgets.map(widget => <li key={widget.id} className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900">
              <h3 className="break-words font-medium">{widget.title}</h3>
              {widget.description && <p className="mt-2 text-sm text-slate-500">{widget.description}</p>}
            </li>)}
          </ul>}
        </section>}
        <section className="mt-8 rounded-xl border border-slate-200 p-5 dark:border-slate-700">
          <h2 className="mb-4 font-semibold">{t("Recent activity", "Последняя активность")}</h2>
          {data.recentActivity.length === 0 ? <p className="text-sm text-slate-500">{t("No visible audit activity for this period.", "За этот период нет доступных событий аудита.")}</p> :
            <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr><th scope="col" className="p-2">{t("Action", "Действие")}</th><th scope="col" className="p-2">{t("Resource", "Ресурс")}</th><th scope="col" className="p-2">{t("Time", "Время")}</th></tr></thead><tbody>
            {data.recentActivity.map(row => <tr key={row.id} className="border-t border-slate-200 dark:border-slate-700"><td className="p-2">{row.action}</td><td className="p-2">{row.resource ?? "—"}</td><td className="p-2">{new Date(row.createdAt).toLocaleString()}</td></tr>)}
            </tbody></table></div>}
        </section>
      </>}
  </AppShell>;
}
