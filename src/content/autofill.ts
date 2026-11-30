import type { MappedField } from "./field-mapper";
type FormElement = MappedField["element"];

const SUPPORTED_TYPES = ["text", "email", "tel", "url"];

const isVisible = (element: FormElement): boolean => element.getClientRects().length > 0;

const hasValue = (element: FormElement): boolean => element.value.trim().length > 0; const isEditable = (element: FormElement): boolean => element.isConnected && !element.matches(":disabled");

const isSupportedInput = (element: HTMLInputElement): boolean => SUPPORTED_TYPES.includes(element.type);

const isReadOnly = (
    element: HTMLInputElement | HTMLTextAreaElement
): boolean => element.readOnly;


const canFill = (element: FormElement): boolean => (
    isVisible(element) &&
    isEditable(element) &&
    !hasValue(element)
);

const dispatchFieldEvents = (element: FormElement): void => {
    element.dispatchEvent(new Event("input", { bubbles: true }));
    element.dispatchEvent(new Event("change", { bubbles: true }));
};

const setFieldValue = (
    element: FormElement,
    value: string
): boolean => {
    element.value = value;
    dispatchFieldEvents(element);

    return element.value === value;
};


const fillTextarea = (
    element: HTMLTextAreaElement,
    value: string
): boolean => !isReadOnly(element) && setFieldValue(element, value);

const fillInput = (
    element: HTMLInputElement,
    value: string
): boolean => {
    if (!isSupportedInput(element) || isReadOnly(element)) {
        return false;
    }

    return setFieldValue(element, value);
};
const fillField = (field: MappedField): boolean => {
    const { element, value } = field;

    if (!canFill(element)) {
        return false;
    }

    if (element instanceof HTMLInputElement) {
        return fillInput(element, value);
    }

    if (element instanceof HTMLTextAreaElement) {
        return fillTextarea(element, value);
    }


    return false;
};



export const autofillFields = (fields: MappedField[]): number =>
    fields.filter(fillField).length;