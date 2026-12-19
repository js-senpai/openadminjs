import { defineResource } from "@openadminjs/core";

export const filesResource = defineResource({
  name: "files",
  label: { en: "Files", ru: "Файлы" },
  model: "fileAsset",
  titleField: "filename",
  icon: "Image",
  permissions: { read: "files.read", create: "files.create", update: "files.update", delete: "files.delete" },
  fields: {
    id: { type: "id", create: false, edit: false, list: false },
    filename: { type: "text", label: { en: "Filename", ru: "Имя файла" }, searchable: true, edit: false },
    path: { type: "text", label: { en: "Path", ru: "Путь" }, list: false, edit: false },
    mimeType: { type: "text", label: "MIME", filterable: true, edit: false },
    size: { type: "number", label: { en: "Size", ru: "Размер" }, edit: false },
    isPublic: { type: "boolean", label: { en: "Public image", ru: "Публичное изображение" } },
    createdAt: { type: "datetime", label: { en: "Created", ru: "Создано" }, create: false, edit: false }
  }
});

export const auditLogsResource = defineResource({
  name: "audit-logs",
  label: { en: "Audit Logs", ru: "Журнал аудита" },
  model: "auditLog",
  titleField: "action",
  icon: "History",
  permissions: { read: "audit-logs.read" },
  fields: {
    id: { type: "id", create: false, edit: false, list: false },
    action: { type: "badge", label: { en: "Action", ru: "Действие" }, filterable: true },
    resource: { type: "text", label: { en: "Resource", ru: "Ресурс" }, filterable: true },
    userId: { type: "text", label: { en: "Actor ID", ru: "ID автора" }, searchable: true, filterable: true },
    resourceId: { type: "text", label: { en: "Record ID", ru: "ID записи" }, searchable: true, filterable: true },
    createdAt: { type: "datetime", label: { en: "Created", ru: "Создано" }, create: false, edit: false, sortable: true }
  }
});

export const settingsResource = defineResource({
  name: "settings",
  label: { en: "Settings", ru: "Настройки" },
  model: "setting",
  titleField: "key",
  icon: "Settings",
  permissions: { read: "settings.read", update: "settings.update" },
  fields: {
    id: { type: "id", create: false, edit: false, list: false },
    key: { type: "text", label: { en: "Key", ru: "Ключ" }, searchable: true },
    group: { type: "text", label: { en: "Group", ru: "Группа" }, filterable: true },
    type: { type: "select", label: { en: "Type", ru: "Тип" }, options: ["string", "boolean", "number", "json", "color"] },
    value: { type: "json", label: { en: "Value", ru: "Значение" } }
  }
});
