"use client";

import React, { useState } from "react";
import { Filter, X } from "lucide-react";
import type { ResourceMeta } from "../lib/api";
import { FILTER_LIMIT, filterableFields, filterOperators, operatorLabels, validateFilters, type FilterOperator, type ResourceFilter } from "../lib/resource-list-query";
import { useUiText } from "../lib/ui-text";

export function ResourceFilters({ resource, filters, onChange, disabled = false }: {
  resource: ResourceMeta;
  filters: ResourceFilter[];
  onChange: (filters: ResourceFilter[]) => void;
  disabled?: boolean;
}) {
  const uiText = useUiText();
  const operatorText = (operator: FilterOperator) => uiText(operatorLabels[operator], ({
    eq: "Равно", ne: "Не равно", contains: "Содержит", gt: "Больше", gte: "Не меньше", lt: "Меньше", lte: "Не больше"
  } as const)[operator]);
  const entries = filterableFields(resource.fields);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [operator, setOperator] = useState<FilterOperator>("eq");
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const field = entries.find(([key]) => key === name)?.[1];
  if (!entries.length && !filters.length) return null;
  function apply() {
    if (disabled) return;
    const next = [...filters, { field: name, op: operator, value }];
    const issue = validateFilters(resource.fields, next);
    if (issue) { setError(issue); return; }
    onChange(next);
    setValue("");
    setError(null);
  }
  return <section aria-label="Record filters" className="space-y-2">
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" disabled={disabled} aria-expanded={open} onClick={() => setOpen(previous => !previous)} className="btn-ghost inline-flex items-center gap-2">
        <Filter className="h-4 w-4" />{uiText("Filters", "Фильтры")}
      </button>
      {filters.map((filter, index) => {
        const label = (resource.fields[filter.field]?.label ?? filter.field) + " " + operatorText(filter.op) + " " + filter.value;
        return <button key={filter.field + ":" + filter.op} type="button" disabled={disabled}
          aria-label={uiText("Remove " + label, "Удалить фильтр " + label)} onClick={() => { setError(null); onChange(filters.filter((_,i)=>i!==index)); }}
          className="inline-flex max-w-full items-center gap-1 rounded-full border border-slate-200 px-3 py-1 text-xs dark:border-slate-700">
          <span className="truncate">{label}</span><X className="h-3 w-3 shrink-0" />
        </button>;
      })}
      {filters.length > 0 && <button type="button" disabled={disabled} className="btn-ghost text-xs" onClick={() => { setError(null); onChange([]); }}>{uiText("Clear filters", "Очистить фильтры")}</button>}
    </div>
    {open && <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
      <div className="flex flex-wrap items-end gap-2">
        <label className="flex min-w-32 flex-1 flex-col gap-1 text-xs">{uiText("Filter field", "Поле фильтра")}
          <select className="input-base" disabled={disabled} value={name} onChange={e=>{setName(e.target.value);setOperator("eq");setValue("");setError(null);}}>
            <option value="">{uiText("Choose a field", "Выберите поле")}</option>{entries.map(([key,meta])=><option key={key} value={key}>{meta.label ?? key}</option>)}
          </select>
        </label>
        <label className="flex min-w-32 flex-1 flex-col gap-1 text-xs">{uiText("Operator", "Оператор")}
          <select className="input-base" disabled={disabled || !field} value={operator} onChange={e=>{setOperator(e.target.value as FilterOperator);setError(null);}}>
            {(field ? filterOperators(field) : ["eq" as const]).map(op=><option key={op} value={op}>{operatorText(op)}</option>)}
          </select>
        </label>
        <label className="flex min-w-40 flex-[2] flex-col gap-1 text-xs">{uiText("Filter value", "Значение фильтра")}
          {field?.type === "boolean" || field?.options?.length ? <select className="input-base" disabled={disabled} value={value} onChange={e=>{setValue(e.target.value);setError(null);}}>
            <option value="">{uiText("Choose a value", "Выберите значение")}</option>{field.type === "boolean" ? <><option value="true">{uiText("Yes", "Да")}</option><option value="false">{uiText("No", "Нет")}</option></> : field.options?.map(option=><option key={option} value={option}>{option}</option>)}
          </select> : <input className="input-base" disabled={disabled || !field} maxLength={256} value={value}
            placeholder={field?.type === "date" || field?.type === "datetime" ? uiText("YYYY-MM-DD or ISO timestamp", "ГГГГ-ММ-ДД или дата и время ISO") : field?.type === "relation" ? uiText("Record ID", "ID записи") : uiText("Value", "Значение")}
            onChange={e=>{setValue(e.target.value);setError(null);}} onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();apply();}}} />}
        </label>
        <button type="button" disabled={disabled || !field || filters.length >= FILTER_LIMIT} className="btn-primary" onClick={apply}>{uiText("Apply filter", "Применить фильтр")}</button>
      </div>
      {error && <p role="alert" className="mt-2 text-xs text-red-600">{error}</p>}
    </div>}
  </section>;
}
