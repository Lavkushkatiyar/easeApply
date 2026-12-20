import { isCombobox } from "./combobox";

type FormElement = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement | HTMLButtonElement;
export interface DetectedField {
  element: FormElement;
  tagName: string;
  type: string;
  id: string;
  name: string;
  placeholder: string;
  isCombobox: boolean;
  label: string;
  options: {
    text: string;
    value: string;
  }[];
  required: boolean;
}


const generateFieldId = (
  element: FormElement,
): DetectedField => {
  const labels = Array.from(element.labels ?? [])
    .map(label => {
      if (!(element instanceof HTMLSelectElement) || !label.contains(element)) {
        return label.textContent?.trim() ?? "";
      }
      // A wrapping label includes every option in its textContent.
      const copy = label.cloneNode(true) as HTMLLabelElement;
      copy.querySelector("select")?.remove();
      return copy.textContent?.trim() ?? "";
    })
    .filter((text) => text.length > 0)
    .join(" ");

  const labelledBy = (element.getAttribute("aria-labelledby") ?? "").trim().split(/\s+/)
    .map(id => element.ownerDocument.getElementById(id)?.textContent?.trim())
    .filter(Boolean)
    .join(" ");

  const field: DetectedField = {
    element,
    tagName: element.tagName.toLowerCase(),
    type:
      element instanceof HTMLInputElement
        ? element.type
        : element instanceof HTMLSelectElement
          ? element.type
          : element.tagName.toLowerCase(),
    id: element.id,
    name: element.name,
    placeholder: element.getAttribute("placeholder") ?? "",
    label: (element instanceof HTMLButtonElement &&
      element.closest("fieldset")?.querySelector(":scope > legend")?.textContent?.trim()) || labelledBy || labels,
    required: element.getAttribute("aria-required") === "true" ||
      (!(element instanceof HTMLButtonElement) && element.required),
    isCombobox: isCombobox(element),
    options:
      element instanceof HTMLSelectElement
        ? Array.from(element.options).map((option) => ({
            text: option.text,
            value: option.value,
          }))
        : [],
  };
  return field;
};

export const detectFormFields = (
  root: ParentNode = document,
): DetectedField[] =>
  Array.from(
    root.querySelectorAll<FormElement>(
      'input, textarea, select, button[role="combobox"], button[aria-haspopup="listbox"]',
    ),
  ).filter(element => {
    if (!(element instanceof HTMLInputElement) || !["hidden", "text"].includes(element.type)) return true;
    const button = element.closest("fieldset")?.querySelector('button[aria-haspopup="listbox"]');
    return !button?.getClientRects().length ||
      !(element.type === "hidden" || element.readOnly || element.tabIndex < 0 || element.id === button.getAttribute("aria-controls") || element.name && element.name === button.getAttribute("name"));
  }).map(generateFieldId);
