type Field = { type: string; create?: boolean; edit?: boolean; required?: boolean; sensitive?: boolean; options?: readonly string[]; integer?: boolean; decimalScale?: number; maxLength?: number; min?: number; max?: number };
type Fields = Record<string, Field>;
type Mode = "create" | "edit";
export function editableFields<T extends Field>(fields: Record<string, T>, mode: Mode): [string, T][] {
  return Object.entries(fields).filter(([, field]) => field[mode] !== false && !["id", "hidden", "computed"].includes(field.type) && (!field.sensitive || field.type === "password"));
}
export function normalizeValue(value: unknown, type: string): string {
  if (value == null) return "";
  if (type === "json") return JSON.stringify(value, null, 2);
  if (type === "password") return "";
  return String(value);
}
export function buildFormPayload(fields: Fields, mode: Mode, values: Record<string, string>, initialData?: Record<string, unknown> | null): { payload: Record<string, unknown>; errors: Record<string, string[]> } {
  const entries: [string, unknown][] = [];
  const errors: Record<string, string[]> = Object.create(null);
  if (mode === "edit" && !initialData) return { payload: {}, errors: { _form: ["Record is not loaded."] } };
  for (const [name, field] of editableFields(fields, mode)) {
    const raw = values[name] ?? "";
    if (mode === "edit" && raw === normalizeValue(initialData?.[name], field.type)) continue;
    const fail = (message: string) => { errors[name] = [message]; };
    if (!raw.trim()) {
      if (field.required) { fail("Required"); continue; }
      if (mode === "create") continue;
      if (["text", "textarea", "richtext", "markdown", "code"].includes(field.type)) entries.push([name, raw]);
      else if (field.type === "url") entries.push([name, null]);
      else fail("Clearing this field is not supported. Enter a value.");
      continue;
    }
    let value: unknown = raw;
    if (field.type === "number" || field.type === "money") {
      const number = Number(raw);
      if (field.integer && (!/^-?\d+(?:\.0+)?$/.test(raw.trim()) || !Number.isSafeInteger(number))) { fail("Enter a safe whole number."); continue; }
      if (!/^-?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(raw) || !Number.isFinite(number)) { fail("Enter a finite number."); continue; }
      if (typeof field.min === "number" && number < field.min) { fail(`Must be ≥ ${field.min}.`); continue; }
      if (typeof field.max === "number" && number > field.max) { fail(`Must be ≤ ${field.max}.`); continue; }
      value = number;
    } else if (field.type === "decimal") {
      if (!/^-?\d+(?:\.\d+)?$/.test(raw)) { fail("Enter a decimal value."); continue; }
      if (typeof field.decimalScale === "number" && (raw.split(".")[1]?.length ?? 0) > field.decimalScale) {
        fail(`Use at most ${field.decimalScale} decimal places.`); continue;
      }
      if (typeof field.maxLength === "number" && raw.length > field.maxLength) {
        fail(`Max ${field.maxLength} characters.`); continue;
      }
    } else if (field.type === "boolean") {
      if (raw !== "true" && raw !== "false") { fail("Select true or false."); continue; }
      value = raw === "true";
    } else if ((field.type === "select" || field.type === "badge") && field.options?.length && !field.options.includes(raw)) {
      fail("Select an available option."); continue;
    } else if (field.type === "json") {
      try { value = JSON.parse(raw); } catch { fail("Enter valid JSON."); continue; }
    }
    entries.push([name, value]);
  }
  return { payload: Object.fromEntries(entries), errors: { ...errors } };
}

// Revalidate only an already-reported field when its value changes.
export function refreshFieldError(previous: Record<string, string[]>, name: string, field: Field, mode: Mode, value: string, initialData?: Record<string, unknown> | null): Record<string, string[]> {
  if (!Object.hasOwn(previous, name)) return previous;
  const next = { ...previous };
  const result = buildFormPayload({ [name]: field }, mode, { [name]: value }, initialData);
  if (Object.hasOwn(result.errors, name)) next[name] = result.errors[name]!;
  else delete next[name];
  return next;
}
