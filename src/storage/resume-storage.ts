import { openDB, type DBSchema } from "idb";

export interface StoredResume {
    name: string;
    type: string;
    size: number;
    file: Blob;
    uploadedAt: string;
}

interface ApplyEaseDB extends DBSchema {
    resumes: {
        key: string;
        value: StoredResume;
    };
}

const ACTIVE_RESUME = "active";
const MAX_FILE_SIZE = 5 * 1024 * 1024;

const dbPromise = openDB<ApplyEaseDB>("applyease", 1, {
    upgrade(db) {
        db.createObjectStore("resumes");
    },
});

export const saveResume = async (
    file: File,
): Promise<void> => {
    if (!/\.(pdf|docx)$/i.test(file.name)) {
        throw new Error("Only PDF and DOCX files are supported.");
    }

    if (file.size === 0 || file.size > MAX_FILE_SIZE) {
        throw new Error("Resume must be between 1 byte and 5 MB.");
    }

    const db = await dbPromise;

    await db.put("resumes", {
        name: file.name,
        type: file.type,
        size: file.size,
        file,
        uploadedAt: new Date().toISOString(),
    }, ACTIVE_RESUME);
};

export const getResume = async (): Promise<StoredResume | undefined> => {
    const db = await dbPromise;

    return db.get("resumes", ACTIVE_RESUME);
};

export const removeResume = async (): Promise<void> => {
    const db = await dbPromise;

    await db.delete("resumes", ACTIVE_RESUME);
};