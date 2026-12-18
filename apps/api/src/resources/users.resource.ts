import { defineResource } from "@openadminjs/core";

export default defineResource({
  name: "users",
  label: { en: "Users", ru: "Пользователи" },
  model: "user",
  titleField: "email",
  icon: "Users",
  permissions: { read: "users.read" },
  fields: {
    id: { type: "id", label: "ID", create: false, edit: false, list: false },
    email: { type: "email", label: { en: "Email", ru: "Эл. почта" }, searchable: true, sortable: true },
    passwordHash: { type: "hidden", label: "Password hash" },
    name: { type: "text", label: { en: "Name", ru: "Имя" }, searchable: true },
    avatarUrl: { type: "image", label: { en: "Avatar", ru: "Аватар" }, list: false },
    status: { type: "badge", label: { en: "Status", ru: "Статус" }, filterable: true },
    createdAt: { type: "datetime", label: { en: "Created", ru: "Создано" }, create: false, edit: false, sortable: true }
  }
});
