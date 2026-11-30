import type { MappedField } from "./field-mapper";

const fillField = (field: MappedField): boolean => {
    const { element, value } = field;

    if (!(element instanceof HTMLInputElement)) {
        return false;
    }

    if (
        element.disabled ||
        element.readOnly ||
        element.type === "hidden" ||
        element.value.trim() ||
        element.getClientRects().length === 0
    ) {
        return false;
    }

    const supportedTypes = ["text", "email", "tel", "url"];

    if (!supportedTypes.includes(element.type)) {
        return false;
    }

    element.value = value;

    element.dispatchEvent(
        new Event("input", { bubbles: true })
    );

    element.dispatchEvent(
        new Event("change", { bubbles: true })
    );

    return element.value === value;
}

export const autofillFields = (fields: MappedField[]): number => {
    return fields.filter(fillField).length;
}