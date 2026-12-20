import { getListbox, isCombobox, waitForValue } from "./combobox";
import type { DetectedField } from "./field-detector";
import type { FactAnswer } from "../storage/fact-storage";

export interface FactSuggestion {
    question: string;
    answer: FactAnswer;
}

export const BLOCKED_QUESTIONS =
    /\b(password|passcode|otp|pin|aadhaar|passport|bank account|cvv|security code|credit card|social security|ssn|one[- ]time code)\b/i;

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

    if (!group) {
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
    getFields: () => DetectedField[],
    onSuggestion: (suggestion: FactSuggestion) => void,
    signal: AbortSignal,
): void => {
    const captureSelection = (event: MouseEvent | KeyboardEvent) => {
        if (event instanceof KeyboardEvent && !["Enter", " "].includes(event.key)) return;
        if (
            !event.isTrusted ||
            !(event.target instanceof Element)
        ) {
            return;
        }

        const option = event.target.closest('[role="option"]');
        const listbox = event.target.closest('[role="listbox"]');
        const trigger = event instanceof KeyboardEvent && event.target.closest('button[aria-haspopup="listbox"]');
        if ((!listbox && !trigger) || option?.getAttribute("aria-disabled") === "true") return;

        const field = getFields().find(({ element, isCombobox: combo }) =>
            combo && isCombobox(element) && (element === trigger || (listbox && getListbox(element) === listbox)),
        );
        if (!field) return;

        const question = getFactQuestion(field);

        if (!question || BLOCKED_QUESTIONS.test(question)) {
            return;
        }

        const button = field.element instanceof HTMLButtonElement ? field.element : undefined;
        const isMultiple = listbox?.getAttribute("aria-multiselectable") === "true";
        if (button && !isMultiple) {
            // A click can be rejected. Only suggest the value the portal displays.
            const previous = button.innerText.trim();
            void waitForValue(button, () => {
                const value = button.innerText.trim();
                return button.isConnected && value && value !== previous ? value : undefined;
            }, 600).then(answer => {
                if (!signal.aborted && answer) {
                    onSuggestion({ question, answer: /^select( one)?(…|\.\.\.)?$/i.test(answer) ? "" : answer });
                }
            });
            return;
        }

        if (!option) return;
        const optionText = option.textContent?.trim() ?? "";
        setTimeout(() => {
            if (signal.aborted) return;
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
    };
    document.addEventListener("click", captureSelection, { capture: true, signal });
    document.addEventListener("keydown", captureSelection, { capture: true, signal });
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

    const label = getLabel(field);
    if (/^(month|year|mm|yyyy)$/i.test(label) || ["month", "date"].includes(field.type)) return "";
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
    getFields: () => DetectedField[],
    onSuggestion: (suggestion: FactSuggestion) => void,
): void => {
    stopFactCapture();

    captureController = new AbortController();
    registerComboboxCapture(
        getFields,
        onSuggestion,
        captureController.signal,
    );

    document.addEventListener(
        "change",
        (event) => {
            if (!event.isTrusted || !event.target) {
                return;
            }

            const field = getFields().find(item => item.element === event.target);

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
        { capture: true, signal: captureController.signal },
    );
};