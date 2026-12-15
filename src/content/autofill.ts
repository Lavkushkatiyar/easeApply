import type { MappedField } from "./field-mapper";
import { fillCombobox, isCombobox } from "./combobox";
type FormElement = MappedField["element"];
const SUPPORTED_TYPES = ["text", "email", "tel", "url"];

const isVisible = (element: FormElement): boolean =>
  element.getClientRects().length > 0;

const isChoiceInput = (element: HTMLInputElement): boolean =>
  ["radio", "checkbox"].includes(element.type);

const hasValue = (element: FormElement): boolean => {
  if (element instanceof HTMLSelectElement && element.multiple) {
    return Array.from(element.selectedOptions).some(option => option.value !== "");
  }

  if (element instanceof HTMLInputElement && isChoiceInput(element)) {
    return element.checked;
  }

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

const canFill = async (element: FormElement): Promise<boolean> => {
  if (element instanceof HTMLInputElement && isCombobox(element)) {
    console.log("need to call this")
    return await fillCombobox(element, element.value);
  }
  return isVisible(element) && isEditable(element) && !hasValue(element);
}



const dispatchFieldEvents = (element: FormElement): void => {
  element.dispatchEvent(new Event("input", { bubbles: true }));
  element.dispatchEvent(new Event("change", { bubbles: true }));
};

const setFieldValue = (element: FormElement, value: string): boolean => {
  element.value = value;
  dispatchFieldEvents(element);



  return element.value === value;
};

const fillTextarea = (element: HTMLTextAreaElement, value: string): boolean =>
  !isReadOnly(element) && setFieldValue(element, value);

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

  if (element.type === "date") {
    return fillDate(element, value);
  }

  if (element.type === "number") {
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

const fillSkillSelect = (element: HTMLSelectElement, options: HTMLOptionElement[]): boolean => {
  const matches = Array.from(element.options).filter(option =>
    !option.matches(":disabled") && options.includes(option),
  );
  if (!matches.length || (!element.multiple && matches.length !== 1)) return false;

  for (const option of element.options) {
    option.selected = matches.includes(option);
  }
  dispatchFieldEvents(element);
  return matches.every(option => option.selected);
};

const fillField = async (field: MappedField): Promise<boolean> => {
  const { element, value } = field;

  if (!canFill(element)) {
    return false;
  }

  if (element instanceof HTMLInputElement && isCombobox(element)) {
    return typeof value === "string" ? await fillCombobox(element, value) : false;
  }

  if (Array.isArray(value)) {
    return element instanceof HTMLSelectElement && fillSkillSelect(element, value);
  }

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
): Promise<number> => {
  let filledCount = 0;

  for (const field of fields) {
    if (await fillField(field)) {
      filledCount++;
    }
  }

  return filledCount;
};
