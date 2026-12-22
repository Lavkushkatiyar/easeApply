import { dateControl, datePart } from "./date-controls";
import type { DetectedField } from "./field-detector";

export const BLOCKED_QUESTIONS =
    /\b(password|passcode|otp|pin|aadhaar|passport|bank account|cvv|security code|credit card|social security|ssn|one[- ]time code)\b/i;
export const CONTEXT_DEPENDENT_QUESTIONS =
    /\b(this company|this role|this position|this employer)\b/i;

const getLabel = (field: DetectedField): string => {
    const { element } = field;
    const label = field.label.trim() || element.getAttribute("aria-label")?.trim();
    if (label) return label;

    // Workday may put the entire question in a legend above a lone text box.
    if (element instanceof HTMLTextAreaElement || field.type === "text") {
        const group = element.closest("fieldset");
        if (group?.querySelectorAll('input:not([type="hidden"]), textarea, select').length === 1) {
            return group.querySelector(":scope > legend")?.textContent?.trim() ?? "";
        }
    }
    return "";
};

export const getChoiceLabel = (element: HTMLInputElement): string =>
    Array.from(element.labels ?? [])
        .map((label) => label.textContent?.trim() ?? "")
        .join(" ")
        .trim() || element.value;

export const getChoiceGroup = (
    element: HTMLInputElement,
): Element | null =>
    element.closest('fieldset, [role="group"], [role="radiogroup"]');

const getGroupQuestion = (
    element: HTMLInputElement,
): string => {
    const group = getChoiceGroup(element);

    return (
        group?.getAttribute("aria-label") ||
        group?.querySelector(":scope > legend")?.textContent ||
        ""
    ).trim();
};

export const getFactQuestion = (
    field: DetectedField,
): string => {
    const { element } = field;

    if (
        element instanceof HTMLInputElement &&
        ["radio", "checkbox"].includes(element.type)
    ) {
        return getGroupQuestion(element);
    }

    // Record-specific date fragments must never be learned or replayed as global facts.
    const label = getLabel(field);
    if (datePart(element, label) || dateControl(field, label) || ["date", "month"].includes(field.type)) return "";
    return label;
};

export function getDraftQuestion(field: DetectedField): string | undefined {
    if (field.type !== "textarea") return;
    const question = getFactQuestion(field);
    if (question.length <= 1_000 && CONTEXT_DEPENDENT_QUESTIONS.test(question) && !BLOCKED_QUESTIONS.test(question)) {
        return question;
    }
}
