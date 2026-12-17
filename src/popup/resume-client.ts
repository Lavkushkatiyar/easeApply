import { getResume } from "../storage/resume-storage";

import type {
    ResumePayload,
    ResumeUploadResult,
} from "../content/resume-upload";

const toBase64 = (file: Blob): Promise<string> =>
    new Promise((resolve, reject) => {
        const reader = new FileReader();

        reader.onload = () => {
            if (typeof reader.result !== "string") {
                reject(new Error("Unable to read resume."));
                return;
            }

            resolve(reader.result.split(",")[1]);
        };

        reader.onerror = () => reject(reader.error);

        reader.readAsDataURL(file);
    });


export const getResumePayload = async (): Promise<
    ResumePayload | undefined
> => {
    const resume = await getResume();

    if (!resume) {
        return undefined;
    }

    return {
        name: resume.name,
        type: resume.type,
        base64: await toBase64(resume.file),
    };
};
export const uploadSavedResume = async (
    tabId: number,
): Promise<ResumeUploadResult> => {
    const resume = await getResumePayload();

    if (!resume) {
        return {
            resumeAttached: false,
            error: "No saved resume found.",
        };
    }

    return chrome.tabs.sendMessage(tabId, {
        type: "UPLOAD_RESUME",
        resume,
    }, { frameId: 0 });
};