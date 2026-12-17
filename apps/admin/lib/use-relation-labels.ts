"use client";

import { useEffect, useMemo, useState } from "react";
import { api, type ResourceMeta } from "./api";

type Field = ResourceMeta["fields"][string];
type Batch = { resource: string; field: string; ids: string[] };
type Label = { id: string; label: string };
const BATCH_SIZE = 100;
const lookupKey = (resource: string, field: string, id: string) => JSON.stringify([resource, field, id]);

export function useRelationLabels(fields: readonly [string, Field][], rows: readonly Record<string, unknown>[]) {
  const groups = new Map<string, { resource: string; field: string; ids: Set<string> }>();
  for (const [name, field] of fields) {
    if (field.type !== "relation" || !field.resource || field.sensitive) continue;
    const target = field.displayField ?? "name";
    const key = JSON.stringify([field.resource, target]);
    const group = groups.get(key) ?? { resource: field.resource, field: target, ids: new Set<string>() };
    groups.set(key, group);
    for (const row of rows) {
      const id = row[name];
      if (typeof id === "string" && id.length && id.length <= 256) group.ids.add(id);
    }
  }
  const batches: Batch[] = [];
  for (const { resource, field, ids } of groups.values()) {
    const unique = Array.from(ids);
    for (let i = 0; i < unique.length; i += BATCH_SIZE) {
      batches.push({ resource, field, ids: unique.slice(i, i + BATCH_SIZE) });
    }
  }
  const key = JSON.stringify(batches);
  const request = useMemo(() => ({ key }), [key]);
  const [result, setResult] = useState<{ request: typeof request; labels: Map<string, string> }>();

  useEffect(() => {
    const requests = JSON.parse(request.key) as Batch[];
    if (requests.length === 0) return;
    const controller = new AbortController();
    const labels = new Map<string, string>();
    let next = 0;
    async function worker() {
      while (!controller.signal.aborted && next < requests.length) {
        const { resource, field, ids } = requests[next++]!;
        try {
          const pairs = await api<Label[]>(`/admin/resources/${encodeURIComponent(resource)}/relation-labels`, {
            method: "POST", body: JSON.stringify({ field, ids }), signal: controller.signal,
          });
          if (!controller.signal.aborted && Array.isArray(pairs)) {
            const requested = new Set(ids);
            for (const pair of pairs) {
              if (pair && requested.has(pair.id) && typeof pair.label === "string" && pair.label.trim()) {
                labels.set(lookupKey(resource, field, pair.id), pair.label);
              }
            }
          }
        } catch { /* An unavailable label does not block the surrounding record. */ }
      }
    }
    void Promise.all([worker(), worker()]).then(() => {
      if (!controller.signal.aborted) setResult({ request, labels });
    });
    return () => controller.abort();
  }, [request]);

  return (field: Field, value: unknown) => {
    if (field.type !== "relation" || !field.resource) return undefined;
    if (typeof value !== "string" || !value) return "—";
    return (result?.request === request ? result.labels.get(lookupKey(field.resource, field.displayField ?? "name", value)) : undefined) ?? "—";
  };
}
