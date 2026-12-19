import { normalizeText } from "../utils/utils";
import type { DetectedField } from "./field-detector";

export function dateControl(field: DetectedField, label: string) {
  const text = normalizeText(label);
  const match = /^(?:(employment|job|work|education|college|course|project) )?(start|end|from|to)(?: date)?(?: (month|year|mm|yyyy|mm yyyy|month year))?$/.exec(text);
  if (!match) return;
  const [, prefix, boundary, suffix] = match;
  const part = suffix || normalizeText(field.placeholder ?? "");
  const key = ["start", "from"].includes(boundary) ? "start" : "end";
  const canonical = [prefix, key, "date"].filter(Boolean).join(" ");
  const format = field.type === "month" ? "native" :
    /^(mm|month)$/.test(part) ? "month" :
    /^(yyyy|year)$/.test(part) ? "year" :
    /^(mm yyyy|month year)$/.test(part) ? "combined" : "full";
  return { canonical, format };
}

export function dateValue(field: DetectedField, label: string, value: string) {
  const control = dateControl(field, label);
  if (!control) return value;
  const match = /^(\d{4})(?:-(0[1-9]|1[0-2])(?:-\d{2})?)?$/.exec(value);
  if (!match) return;
  const [, year, month] = match;
  if (control.format === "year") return year;
  if (!month) return;
  if (control.format === "native") return `${year}-${month}`;
  if (control.format === "combined") return `${month}/${year}`;
  if (control.format === "month") {
    const name = new Date(Date.UTC(2000, Number(month) - 1)).toLocaleString("en", { month: "long", timeZone: "UTC" });
    const labels = [month, String(Number(month)), name, name.slice(0, 3)];
    return field.options?.find(option => labels.includes(option.text.trim()))?.value ?? month;
  }
  return value;
}
