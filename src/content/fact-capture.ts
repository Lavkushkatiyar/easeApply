import type { DetectedField } from "./field-detector";
import type { FactAnswer } from "../storage/fact-storage";

export interface FactSuggestion {
    question: string;
    answer: FactAnswer;
}

const BLOCKED_QUESTIONS =
    /\b(password|passcode|otp|pin|aadhaar|passport|bank account|cvv)\b/i;

let captureController: AbortController | undefined;

const getLabel = (field: DetectedField): string =>
    field.label.trim() ||
    field.element.getAttribute("aria-label")?.trim() ||
    "";

const getChoiceLabel = (element: HTMLInputElement): string =>
    Array.from(element.labels ?? [])
        .map((label) => label.textContent?.trim() ?? "")
        .join(" ")
        .trim() || element.value;

const getChoiceGroup = (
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

const getSelectedChoices = (
    element: HTMLInputElement,
): string[] => {
    const group = getChoiceGroup(element);

    if (!group || !element.name) {
        return [];
    }

    return Array.from(
        group.querySelectorAll<HTMLInputElement>("input"),
    )
        .filter(
            (choice) =>
                choice.type === element.type &&
                choice.name === element.name &&
                choice.form === element.form &&
                getChoiceGroup(choice) === group &&
                choice.checked,
        )
        .map(getChoiceLabel);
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

    return getLabel(field);
};

const readAnswer = (
    element: DetectedField["element"],
): FactAnswer | undefined => {
    if (element instanceof HTMLSelectElement) {
        return element.multiple
            ? Array.from(element.selectedOptions).map(
                (option) => option.text,
            )
            : element.value
                ? element.selectedOptions[0]?.text
                : "";
    }

    if (element instanceof HTMLTextAreaElement) {
        return element.value.trim();
    }

    if (!(element instanceof HTMLInputElement)) {
        return undefined;
    }

    if (element.type === "radio") {
        return getSelectedChoices(element)[0] ?? "";
    }

    if (element.type === "checkbox") {
        return getSelectedChoices(element);
    }

    if (["text", "number", "search", "url"].includes(element.type)) {
        return element.value.trim();
    }

    return undefined;
};

export const stopFactCapture = (): void => {
    captureController?.abort();
    captureController = undefined;
};

export const startFactCapture = (
    unresolvedFields: DetectedField[],
    onSuggestion: (suggestion: FactSuggestion) => void,
): void => {
    stopFactCapture();

    captureController = new AbortController();

    const fields = new Map<EventTarget, DetectedField>(
        unresolvedFields.map((field) => [field.element, field]),
    );

    document.addEventListener(
        "change",
        (event) => {
            if (!event.isTrusted || !event.target) {
                return;
            }

            const field = fields.get(event.target);

            if (!field) {
                return;
            }

            const question = getFactQuestion(field);

            if (!question || BLOCKED_QUESTIONS.test(question)) {
                return;
            }

            const answer = readAnswer(field.element);

            if (answer === undefined) {
                return;
            }

            onSuggestion({ question, answer });
        },
        { signal: captureController.signal },
    );
};