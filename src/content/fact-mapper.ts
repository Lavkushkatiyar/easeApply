import type { DetectedField } from "./field-detector";
import type { MappedField } from "./field-mapper";

import {
    getFacts,
    normalizeQuestion,
    type FactAnswer,
} from "../storage/fact-storage";

import {
    getFactQuestion,
    getChoiceLabel,
    BLOCKED_QUESTIONS,
} from "./fact-question";

const CONTEXT_DEPENDENT_QUESTIONS =
    /\b(this company|this role|this position|this employer)\b/i;

const resolveAnswer = (
    field: DetectedField,
    answer: FactAnswer,
): FactAnswer | undefined => {
    const { element } = field;

    if (
        element instanceof HTMLInputElement &&
        ["radio", "checkbox"].includes(element.type)
    ) {
        const answers = Array.isArray(answer) ? answer : [answer];
        const label = normalizeQuestion(getChoiceLabel(element));

        const matches = answers.some(
            (value) => normalizeQuestion(value) === label,
        );

        return matches ? element.value : undefined;
    }

    if (field.isCombobox) {
        return answer;
    }

    if (element instanceof HTMLSelectElement) {
        return element.multiple || typeof answer === "string"
            ? answer
            : undefined;
    }

    return Array.isArray(answer)
        ? answer.join(", ")
        : answer;
};

export const mapSavedFacts = async (
    fields: DetectedField[],
): Promise<MappedField[]> => {
    const facts = await getFacts();
    const mapped: MappedField[] = [];

    for (const field of fields) {
        const question = getFactQuestion(field);

        if (
            !question ||
            BLOCKED_QUESTIONS.test(question) ||
            CONTEXT_DEPENDENT_QUESTIONS.test(question)
        ) {
            continue;
        }

        const key = normalizeQuestion(question);

        if (!Object.hasOwn(facts, key)) {
            continue;
        }

        const value = resolveAnswer(field, facts[key].answer);
        if (value?.length) {
            mapped.push({
                element: field.element,
                value: Array.isArray(value)
                    ? { skills: value }
                    : value,
            });
        }
    }

    return mapped;
};