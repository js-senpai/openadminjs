import { defineResource } from "@openadminjs/core";

export default defineResource({
  name: "support-agents",
  label: "Support agents",
  model: "supportAgent",
  titleField: "name",
  icon: "Users",
  permissions: { read: "support-agents.read" },
  fields: {
    id: { type: "id", label: "ID", create: false, edit: false, list: false },
    name: { type: "text", label: "Name", create: false, edit: false, searchable: true, sortable: true }
  }
});
