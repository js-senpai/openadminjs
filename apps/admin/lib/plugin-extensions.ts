import { api } from "./api";

export type PluginMenu = { id: string; title: string; route?: string };

export async function loadPluginMenus(signal: AbortSignal): Promise<PluginMenu[]> {
  const entries = await api<Array<PluginMenu & { kind: string }>>("/admin/plugins/extensions", { signal });
  if (!Array.isArray(entries)) return [];
  return entries.filter(entry => entry.kind === "menu" && /^[a-z][a-z0-9-]{0,63}$/.test(entry.id))
    .map(({ id, title, route }) => ({ id, title, route }));
}
