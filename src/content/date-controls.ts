import { normalizeText } from "../utils/utils";
import type { DetectedField } from "./field-detector";

// Workday exposes the two halves as "Month" and "Year". The boundary
// belongs to the surrounding form field, sometimes several wrappers up.
export function datePart(element: DetectedField["element"], label: string) {
  const automation = element.getAttribute("data-automation-id") ?? "";
  const segment = /dateSection(Month|Year)\b/i.exec(automation + " " + element.id);
  if (segment) return segment[1].toLowerCase();
  const text = normalizeText(label);
  if (/^(month|mm)$/.test(text)) return "month";
  if (/^(year|yyyy)$/.test(text)) return "year";
}

export function segmentLabel(element: DetectedField["element"], label: string): string {
  const part = datePart(element, label);
  if (!part) return label;
  for (let node: Element | null = element; node && node.tagName !== "FORM"; node = node.parentElement) {
    const id = normalizeText([node.id, node.getAttribute("data-automation-id")].join(" "));
    const attended = part === "year" && /\b(first|last) year attended\b/.exec(id);
    if (attended) return attended[1] === "first" ? "education start year" : "education end year";
    const boundary = /\b(start|end|from|to) (?:date|year|month)\b/.exec(id)?.[1];
    if (boundary) return boundary + " " + part;
    if (node === element) continue;
    // Never take a sibling date's label from a common row.
    if (node.querySelectorAll('input:not([type="hidden"]), select').length > 2) break;
    const labelledBy = node.getAttribute("aria-labelledby")?.split(/\s+/)
      .map(key => element.ownerDocument.getElementById(key)?.textContent).join(" ");
    const title = node.getAttribute("aria-label") || labelledBy ||
      node.querySelector(":scope > :is(label, legend)")?.textContent;
    const name = normalizeText(title ?? "");
    if (part === "year" && name === "to actual or expected") return "education end year";
    if (/^(from|to|start|end)( date)?$/.test(name)) return name + " " + part;
    if (part === "year" && /^(from|to|start|end) year$/.test(name)) return name;
  }
  return label;
}

export function dateControl(field: DetectedField, label: string) {
  const text = normalizeText(label)
    .replace(/^to actual or expected$/, "education end year")
    .replace(/\byear yyyy$/, "year")
    .replace(/\bstarting year$|\byear started$/, "start year")
    .replace(/\bending year$|\byear ended$/, "end year");
  const match = /^(?:(employment|job|work|education|college|course|project) )?(start|end|from|to)(?: date)?(?: (month|year|mm|yyyy|mm yyyy|month year))?$/.exec(text);
  if (!match) return;
  const [, prefix, boundary, suffix] = match;
  const part = suffix || normalizeText(field.placeholder ?? "");
  // Some forms label the controls simply From / To and express the format
  // through a four-digit limit, numeric range or list of years.
  const yearOnly = !suffix && field.type !== "date" && (
    field.element.getAttribute("maxlength") === "4" ||
    ["min", "max"].some(attr => /^\d{4}$/.test(field.element.getAttribute(attr) ?? "")) ||
    field.options?.some(option => /^\d{4}$/.test(option.text.trim()))
  );
  const key = ["start", "from"].includes(boundary) ? "start" : "end";
  const canonical = [prefix, key, "date"].filter(Boolean).join(" ");
  const format = field.type === "month" ? "native" :
    /^(mm|month)$/.test(part) ? "month" :
    /^(yyyy|year|select year)$/.test(part) || yearOnly ? "year" :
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
