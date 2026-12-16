export type FactAnswer = string | string[];

export interface SavedFact {
    question: string;

    answer: FactAnswer;
    updatedAt: string;
}

export type FactDictionary = Record<string, SavedFact>;

const STORAGE_KEY = "savedFacts";

const normalizeAnswer = (answer: FactAnswer): FactAnswer =>
    Array.isArray(answer)
        ? [...new Set(answer.map((value) => value.trim()).filter(Boolean))]
        : answer.trim();

export const normalizeQuestion = (question: string): string =>
    question
        .normalize("NFKC")
        .trim()
        .toLowerCase()
        .replace(/\s+/g, " ");

export const getFacts = async (): Promise<FactDictionary> => {
    const result = await chrome.storage.local.get(STORAGE_KEY);

    return (result[STORAGE_KEY] as FactDictionary | undefined) ?? {};
};

export const saveFact = async (
    question: string,
    answer: FactAnswer,
): Promise<void> => {
    const key = normalizeQuestion(question);
    const normalizedAnswer = normalizeAnswer(answer);

    if (!key || !normalizedAnswer.length) {
        return;
    }

    const facts = await getFacts();

    await chrome.storage.local.set({
        [STORAGE_KEY]: {
            ...facts,
            [key]: {
                question: question.trim(),
                answer: normalizedAnswer,
                updatedAt: new Date().toISOString(),
            },
        },
    });
};

export const findFact = async (
    question: string,
): Promise<SavedFact | undefined> => {
    const facts = await getFacts();
    const key = normalizeQuestion(question);

    return Object.hasOwn(facts, key)
        ? facts[key]
        : undefined;
};

export const deleteFact = async (
    question: string,
): Promise<void> => {
    const facts = await getFacts();

    delete facts[normalizeQuestion(question)];

    await chrome.storage.local.set({
        [STORAGE_KEY]: facts,
    });
};