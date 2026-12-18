"use client";
import { useSyncExternalStore } from "react";
import { getUiLocale } from "./locale";

const russian: Record<string, string> = {
  Overview: "Обзор", Dashboard: "Панель управления", Resources: "Ресурсы", Operations: "Операции",
  Workspace: "Рабочая область", Jobs: "Задания", "Job logs": "Журнал заданий",
  Notifications: "Уведомления", "Audit logs": "Журнал аудита", "System logs": "Системные журналы",
  Plugins: "Плагины", Assistant: "Ассистент", Settings: "Настройки", Users: "Пользователи",
  Files: "Файлы", Categories: "Категории", Access: "Доступ", "API tokens": "API-токены",
  "Job Logs": "Журнал заданий", "Audit Logs": "Журнал аудита"
};
function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  return () => window.removeEventListener("storage", callback);
}
export function useUiText() {
  const locale = useSyncExternalStore(subscribe, getUiLocale, () => "en");
  return (english: string, translation?: string) => locale.startsWith("ru") ? translation ?? russian[english] ?? english : english;
}
