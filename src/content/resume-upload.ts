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

const CV_GROUP = [
    '[aria-labelledby~="Resume/CV-section"]',
    '[aria-labelledby~="Application-Attachments-section"]',
    '[aria-labelledby~="Resume-section"]',
    '[aria-labelledby~="CV-section"]',
].join(", ");
const UPLOAD_ITEM = '[data-automation-id="file-upload-item"]';
const ITEM_NAME = '[data-automation-id="file-upload-item-name"]';
const SUCCESS = '[data-automation-id="file-upload-successful"]';
const FAILURE = '[data-automation-id="file-upload-error"], [data-automation-id="file-upload-failed"], [data-automation-id="errorMessage"]';
const uploading = new WeakSet<Element>();
// Keep checking the filename on rescans, including after a timeout.
const expectedFiles = new WeakMap<Element, string>();

type UploadState = "empty" | "pending" | "rejected" | "confirmed";

const activeGroup = (group: Element) =>
    !group.closest('[hidden], [inert], [aria-hidden="true"]') && group.getClientRects().length > 0;

function workdayState(group: Element): UploadState {
    const expectedName = expectedFiles.get(group);
    const items = Array.from(group.querySelectorAll(UPLOAD_ITEM));
    // A successful sibling must not mask an incomplete upload.
    if (!expectedName && items.length > 1) return "pending";
    for (const item of items) {
        const name = item.querySelector(ITEM_NAME)?.textContent?.trim();
        if (!name || (expectedName && name !== expectedName)) continue;
        if (item.querySelector(FAILURE)) return "rejected";
        if (item.querySelector(SUCCESS)) return "confirmed";
    }
    if (group.querySelector(FAILURE)) return "rejected";
    return items.length || uploading.has(group) ? "pending" : "empty";
}

export function manualFileChange(input: HTMLInputElement) {
    const group = input.closest(CV_GROUP);
    if (group) expectedFiles.delete(group);
}

export function resumeState(input: HTMLInputElement): UploadState {
    const group = input.closest(CV_GROUP);
    if (!group) return input.files?.length ? "confirmed" : "empty";
    const state = workdayState(group);
    return state === "empty" && input.files?.length ? "pending" : state;
}

// Some forms remove or disable their input once they show an attachment.
export function attachmentRows(fields: DetectedField[]) {
    return Array.from(document.querySelectorAll(CV_GROUP))
        .filter(group => activeGroup(group) && group.querySelector(UPLOAD_ITEM) &&
            !fields.some(field => field.type === "file" && group.contains(field.element)))
        .map(group => ({ recognized: false, filled: workdayState(group) === "confirmed" }));
}

const isResumeField = (field: DetectedField): boolean => {
    if (field.type !== "file") return false;
    const group = field.element.closest(CV_GROUP);
    if (group && !activeGroup(group)) return false;

    const label = normalizeText(
        field.label ||
        field.element.getAttribute("aria-label") ||
        `${field.name} ${field.id}`,
    );

    if (/\b(cover letter|portfolio|photo|certificate)\b/.test(label)) return false;
    if (field.element.matches('[data-automation-id="file-upload-input-ref"]')) return Boolean(group);
    return /\b(resume|résumé|cv|curriculum vitae)\b/.test(label);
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

// Workday may clear or replace the native input as soon as it starts uploading.
// Only the matching item's own success marker confirms that the CV was accepted.
function waitForWorkday(group: Element): Promise<ResumeUploadResult> {
    return new Promise(resolve => {
        const finish = (error?: string) => {
            observer.disconnect();
            clearTimeout(timer);
            resolve({ resumeAttached: !error, error });
        };
        const check = () => {
            const state = workdayState(group);
            if (!expectedFiles.has(group)) return finish("CV selection changed. Check Resume/CV.");
            if (state === "confirmed") finish();
            if (state === "rejected") finish("Workday rejected the CV. Check the upload error and select a file manually.");
        };
        const observer = new MutationObserver(check);
        const timer = setTimeout(() => finish(
            "Workday did not confirm the CV in time. Check Resume/CV before retrying or selecting a file manually.",
        ), 15000);
        observer.observe(group, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["data-automation-id"] });
        check();
    });
}

export const attachResume = async (
    payload: ResumePayload,
    fields?: DetectedField[],
): Promise<ResumeUploadResult> => {
    const inputs = detectResumeInputs(fields);

    if (inputs.length !== 1) {
        return {
            resumeAttached: false,
            error: "Unable to identify a unique resume field.",
        };
    }

    const input = inputs[0];

    const group = input.closest(CV_GROUP);
    const state = resumeState(input);
    if (state === "pending") return { resumeAttached: false, error: "A CV upload is already pending. Check Resume/CV." };
    if (state === "confirmed") {
        return {
            resumeAttached: false,
            error: "A resume is already attached.",
        };
    }

    if (group && state === "rejected" && group.querySelector(UPLOAD_ITEM)) {
        return { resumeAttached: false, error: "Remove the rejected CV in Workday before retrying." };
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

    if (group && uploading.has(group)) return { resumeAttached: false, error: "CV upload in progress." };
    if (group) {
        uploading.add(group);
        expectedFiles.set(group, file.name);
    }
    try {
        input.files = transfer.files;
        input.dispatchEvent(new Event("input", { bubbles: true }));
        input.dispatchEvent(new Event("change", { bubbles: true }));
        if (group) {
            const result = await waitForWorkday(group);
            // Allow a retry after a failure without clearing a manual replacement.
            if (!result.resumeAttached && input.files?.[0] === file) input.value = "";
            return result;
        }

        const resumeAttached = input.files?.[0]?.name === file.name;
        return resumeAttached ? { resumeAttached } : {
            resumeAttached, error: "The form did not retain the CV. Select it manually.",
        };
    } finally {
        if (group) uploading.delete(group);
    }
};
