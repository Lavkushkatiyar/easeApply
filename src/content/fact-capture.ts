import { dateControl, datePart } from "./date-controls";
import type { DetectedField } from "./field-detector";
import type { FactAnswer } from "../storage/fact-storage";

export interface FactSuggestion {
    question: string;
    answer: FactAnswer;
}

const controlsListbox = (
    field: DetectedField,
    listbox: Element,
): boolean => {
    const { element } = field;
    const combobox = element.closest('[role="combobox"]');

    const controls =
        element.getAttribute("aria-controls") ??
        combobox?.getAttribute("aria-controls") ??
        "";

    return Boolean(
        listbox.id && controls.split(/\s+/).includes(listbox.id),
    );
};
export const BLOCKED_QUESTIONS =
    /\b(password|passcode|otp|pin|aadhaar|passport|bank account|cvv)\b/i;

let captureController: AbortController | undefined;

const getLabel = (field: DetectedField): string =>
    field.label.trim() ||
    field.element.getAttribute("aria-label")?.trim() ||
    "";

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



const registerComboboxCapture = (
    fields: DetectedField[],
    onSuggestion: (suggestion: FactSuggestion) => void,
    signal: AbortSignal,
): void => {
    const comboboxes = fields.filter(
        (field) => field.isCombobox,
    );

    document.addEventListener("click", (event) => {
        if (
            !event.isTrusted ||
            !(event.target instanceof Element)
        ) {
            return;
        }

        const option = event.target.closest('[role="option"]');
        const listbox = option?.closest('[role="listbox"]');

        if (!option || !listbox) {
            return;
        }

        if (option.getAttribute("aria-disabled") === "true") {
            return;
        }

        const field = comboboxes.find(
            (field) => controlsListbox(field, listbox),
        );

        if (!field) {
            return;
        }

        const question = getFactQuestion(field);

        if (!question || BLOCKED_QUESTIONS.test(question)) {
            return;
        }

        const optionText = option.textContent?.trim() ?? "";

        const isMultiple =
            listbox.getAttribute("aria-multiselectable") === "true";

        setTimeout(() => {
            if (signal.aborted) {
                return;
            }

            const answer = isMultiple
                ? Array.from(
                    listbox.querySelectorAll(
                        '[role="option"][aria-selected="true"]',
                    ),
                ).map((element) => element.textContent?.trim() ?? "")
                    .filter(Boolean)
                : optionText;

            onSuggestion({ question, answer });
        }, 0);
    }, { capture: true, signal });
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
    registerComboboxCapture(
        unresolvedFields,
        onSuggestion,
        captureController.signal,
    );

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

            if (!field || field.isCombobox) {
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