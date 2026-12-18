import { defineResource } from "@openadminjs/core";

export default defineResource({
  name: "categories",
  label: { en: "Categories", ru: "Категории" },
  model: "category",
  titleField: "name",
  icon: "Folder",
  permissions: {
    read: "categories.read",
    create: "categories.create",
    update: "categories.update",
    delete: "categories.delete"
  },
  fields: {
    id: { type: "id", label: "ID", create: false, edit: false, list: false },
    name: { type: "text", label: { en: "Name", ru: "Имя" }, required: true, searchable: true, sortable: true },
    slug: { type: "slug", label: { en: "Slug", ru: "Слаг" }, from: "name", searchable: true },
    order: { type: "number", label: { en: "Order", ru: "Порядок" }, list: true, sortable: true, min: 0 },
    createdAt: { type: "datetime", label: { en: "Created at", ru: "Создано" }, create: false, edit: false, sortable: true }
  }
});
