import { datePart } from "./date-controls";
import type { MappedField } from "./field-mapper";
import { fillCombobox, isCombobox } from "./combobox";
import { fillSkillControl } from "./skill-controls";
type FormElement = MappedField["element"];
const SUPPORTED_TYPES = ["text", "email", "tel", "url"];

const isVisible = (element: FormElement): boolean =>
  element.getClientRects().length > 0;

const isChoiceInput = (element: HTMLInputElement): boolean =>
  ["radio", "checkbox"].includes(element.type);

export const hasFieldValue = (element: FormElement): boolean => {
  if (element instanceof HTMLButtonElement && isCombobox(element)) {
    const text = element.innerText.trim();
    return Boolean(text) && !/^select( one)?(…|\.\.\.)?$/i.test(text);
  }
  if (element instanceof HTMLSelectElement && element.multiple) {
    return Array.from(element.selectedOptions).some(option => option.value !== "");
  }

  if (element instanceof HTMLInputElement && isChoiceInput(element)) {
    return element.checked;
  }

  if (element instanceof HTMLInputElement && datePart(element, element.getAttribute("aria-label") ?? "") &&
      /^(mm|yyyy)$/i.test(element.value.trim())) return false;
  return element.value.trim().length > 0;
};

const isValidDateInputValue = (value: string): boolean => {
  const input = document.createElement("input");
  input.type = "date";
  input.value = value;

  return value !== "" && input.value === value;
};
const fillDate = (
  element: HTMLInputElement,
  value: string
): boolean =>
  isValidDateInputValue(value) && setFieldValue(element, value);

const hasSelectedRadio = (element: HTMLInputElement): boolean =>
  element.name !== "" &&
  Array.from(
    element.getRootNode() instanceof Document
      ? element.ownerDocument.querySelectorAll("input[type='radio']")
      : [],
  ).some(
    (radio) =>
      radio instanceof HTMLInputElement &&
      radio.name === element.name &&
      radio.form === element.form &&
      radio.checked,
  );

const isEditable = (element: FormElement): boolean =>
  element.isConnected && !element.matches(":disabled");

const isSupportedInput = (element: HTMLInputElement): boolean =>
  SUPPORTED_TYPES.includes(element.type);

const isReadOnly = (element: HTMLInputElement | HTMLTextAreaElement): boolean =>
  element.readOnly;

const dispatchFieldEvents = (element: FormElement): void => {
  element.dispatchEvent(new Event("input", { bubbles: true }));
  element.dispatchEvent(new Event("change", { bubbles: true }));
};

const setFieldValue = (element: FormElement, value: string): boolean => {
  element.value = value;
  dispatchFieldEvents(element);



  return element.value === value;
};

const fillTextarea = (element: HTMLTextAreaElement, value: string): boolean => {
  if (isReadOnly(element)) return false;

  // React tracks assignments through its instance setter. Use the native setter
  // so the input event is observed as a change in controlled textareas.
  const nativeSetter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")?.set;
  if (!nativeSetter) return setFieldValue(element, value);
  nativeSetter.call(element, value);
  dispatchFieldEvents(element);
  return element.value === value;
};

const fillInput = (
  element: HTMLInputElement,
  value: string,
): boolean => {
  if (isChoiceInput(element)) {
    return fillChoiceInput(element, value);
  }

  if (isReadOnly(element)) {
    return false;
  }

  if (datePart(element, element.getAttribute("aria-label") ?? "") && /^\d{1,4}$/.test(value)) {
    // Controlled split inputs commit individual segments on blur.
    element.focus({ preventScroll: true });
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
    if (setter) setter.call(element, value);
    else element.value = value;
    dispatchFieldEvents(element);
    element.blur();
    return element.isConnected && element.value !== "" && Number(element.value) === Number(value) &&
      element.validity.valid && element.getAttribute("aria-invalid") !== "true";
  }

  if (element.type === "date") {
    return fillDate(element, value);
  }

  if (element.type === "number" || element.type === "month") {
    const candidate = element.cloneNode(false) as HTMLInputElement;
    candidate.value = value;
    return candidate.value !== "" && candidate.validity.valid && setFieldValue(element, value);
  }

  return (
    isSupportedInput(element) &&
    setFieldValue(element, value)
  );
};

const setCheckedState = (
  element: HTMLInputElement,
  checked: boolean,
): boolean => {
  element.checked = checked;
  dispatchFieldEvents(element);

  return element.checked === checked;
};

const findMatchingOption = (
  element: HTMLSelectElement,
  value: string,
): HTMLOptionElement | undefined =>
  Array.from(element.options).find(
    (option) =>
      !option.matches(":disabled") &&
      (option.text.trim() === value || option.value === value),
  );

const fillSelect = (element: HTMLSelectElement, value: string): boolean => {
  if (element.multiple) {
    return false;
  }

  const option = findMatchingOption(element, value);

  return option !== undefined && setFieldValue(element, option.value);
};

const fillRadio = (element: HTMLInputElement, value: string): boolean =>
  !hasSelectedRadio(element) &&
  element.value === value &&
  setCheckedState(element, true);

const fillCheckbox = (element: HTMLInputElement, value: string): boolean =>
  element.value === value && setCheckedState(element, true);

const fillChoiceInput = (
  element: HTMLInputElement,
  value: string,
): boolean => {
  if (element.type === "radio") {
    return fillRadio(element, value);
  }

  if (element.type === "checkbox") {
    return fillCheckbox(element, value);
  }

  return false;
};

const fillField = async (field: MappedField): Promise<boolean> => {
  const { element, value } = field;
  if (!isVisible(element) || !isEditable(element) || element.closest('[aria-disabled="true"], [inert]')) {
    return false;
  }

  if (typeof value !== "string") {
    return (element instanceof HTMLSelectElement || isCombobox(element)) &&
      await fillSkillControl(element, value.skills);
  }

  if (hasFieldValue(element)) return false;

  if (isCombobox(element)) return fillCombobox(element, value);

  if (element instanceof HTMLInputElement) {
    return fillInput(element, value);
  }

  if (element instanceof HTMLTextAreaElement) {
    return fillTextarea(element, value);
  }

  if (element instanceof HTMLSelectElement) {
    return fillSelect(element, value);
  }

  return false;
};
export const autofillFields = async (
  fields: MappedField[],
  onFilled?: (element: FormElement) => void,
): Promise<number> => {
  let filledCount = 0;

  for (const field of fields) {
    if (await fillField(field)) {
      filledCount++;
      onFilled?.(field.element);
    }
  }

  return filledCount;
};
