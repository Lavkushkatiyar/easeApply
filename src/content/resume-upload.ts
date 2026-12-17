import {
    detectFormFields,
    type DetectedField,
} from "./field-detector";

import { normalizeText } from "../utils/utils";

export interface ResumePayload {
    name: string;
    type: string;
    base64: string;
}

export interface ResumeUploadResult {
    resumeAttached: boolean;
    error?: string;
}

const isResumeField = (field: DetectedField): boolean => {
    const label = normalizeText(
        field.label ||
        field.element.getAttribute("aria-label") ||
        `${field.name} ${field.id}`,
    );

    return (
        /\b(resume|résumé|cv|curriculum vitae)\b/.test(label) &&
        !/\b(cover letter|portfolio|photo|certificate)\b/.test(label)
    );
};

export const detectResumeInputs = (
    fields: DetectedField[] = detectFormFields(),
): HTMLInputElement[] =>
    fields
        .filter(isResumeField)
        .map((field) => field.element)
        .filter(
            (element): element is HTMLInputElement =>
                element instanceof HTMLInputElement &&
                element.type === "file" &&
                element.isConnected &&
                !element.matches(":disabled"),
        );

const createResumeFile = (payload: ResumePayload): File => {
    const bytes = Uint8Array.from(
        atob(payload.base64),
        (character) => character.charCodeAt(0),
    );

    return new File([bytes], payload.name, {
        type: payload.type,
    });
};

const acceptsFile = (
    element: HTMLInputElement,
    file: File,
): boolean => {
    const accept = element.accept.trim().toLowerCase();

    if (!accept) {
        return true;
    }

    return accept.split(",").some((value) => {
        const format = value.trim();

        if (format.startsWith(".")) {
            return file.name.toLowerCase().endsWith(format);
        }

        if (format.endsWith("/*")) {
            return file.type.startsWith(format.slice(0, -1));
        }

        return file.type === format;
    });
};

export const attachResume = (
    payload: ResumePayload,
    fields?: DetectedField[],
): ResumeUploadResult => {
    const inputs = detectResumeInputs(fields);

    if (inputs.length !== 1) {
        return {
            resumeAttached: false,
            error: "Unable to identify a unique resume field.",
        };
    }

    const input = inputs[0];

    if (input.files?.length) {
        return {
            resumeAttached: false,
            error: "A resume is already attached.",
        };
    }

    const file = createResumeFile(payload);

    if (!acceptsFile(input, file)) {
        return {
            resumeAttached: false,
            error: "This application does not accept the saved resume format.",
        };
    }

    const transfer = new DataTransfer();

    transfer.items.add(file);

    input.files = transfer.files;

    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));

    return {
        resumeAttached: input.files?.[0]?.name === file.name,
    };
};
