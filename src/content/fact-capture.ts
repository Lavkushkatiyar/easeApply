import { getListbox, isCombobox, waitForValue } from "./combobox";
import { dateControl, datePart } from "./date-controls";
import type { DetectedField } from "./field-detector";
import type { FactAnswer } from "../storage/fact-storage";

export interface FactSuggestion {
    question: string;
    answer: FactAnswer;
}

export const BLOCKED_QUESTIONS =
    /\b(password|passcode|otp|pin|aadhaar|passport|bank account|cvv|security code|credit card|social security|ssn|one[- ]time code)\b/i;

interface CaptureSession {
    controller: AbortController;
    getFields: () => DetectedField[];
    onSuggestion: (suggestion: FactSuggestion) => void;
}

let activeCapture: CaptureSession | undefined;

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
    activeCapture?.controller.abort();
    activeCapture = undefined;
};

export const startFactCapture = (
    getFields: CaptureSession["getFields"],
    onSuggestion: CaptureSession["onSuggestion"],
): void => {
    // A review refresh can arrive while the user is typing in the next field.
    // Update the lookup without cancelling pending answers or adding listeners.
    if (activeCapture) {
        activeCapture.getFields = getFields;
        activeCapture.onSuggestion = onSuggestion;
        return;
    }
    const session = { controller: new AbortController(), getFields, onSuggestion };
    activeCapture = session;
    const { signal } = session.controller;
    registerComboboxCapture(() => session.getFields(), answer => session.onSuggestion(answer), signal);

    const suggest = (target: EventTarget) => {
        const field = session.getFields().find(item => item.element === target);
        if (!field || field.isCombobox) return;

        const question = getFactQuestion(field);
        if (!question || BLOCKED_QUESTIONS.test(question)) return;

        const answer = readAnswer(field.element);
        if (answer !== undefined) session.onSuggestion({ question, answer });
    };

    // Wait for a pause before resolving the form. Flush immediately on change
    // and avoid offering the same answer again when the user leaves the field.
    const pending = new WeakMap<EventTarget, number>();
    const offered = new WeakSet<EventTarget>();
    document.addEventListener("input", event => {
        const target = event.target;
        if (!event.isTrusted || !(target instanceof HTMLTextAreaElement ||
            (target instanceof HTMLInputElement && target.type === "text")) || isCombobox(target)) return;

        clearTimeout(pending.get(target));
        pending.delete(target);
        offered.delete(target);
        if (event instanceof InputEvent && event.isComposing) return;

        const value = target.value;
        pending.set(target, window.setTimeout(() => {
            pending.delete(target);
            if (signal.aborted || !target.isConnected || target.value !== value) return;
            offered.add(target);
            suggest(target);
        }, 650));
    }, { capture: true, signal });

    document.addEventListener("change", event => {
        const target = event.target;
        if (!event.isTrusted || !target) return;
        clearTimeout(pending.get(target));
        pending.delete(target);
        if (!offered.delete(target)) suggest(target);
    }, { capture: true, signal });
};
