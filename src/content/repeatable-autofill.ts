import {
    detectRepeatableSections,
    getRepeatableContainers,
    type RepeatableSection,
} from "./repeatable-detector";

import type {
    FieldMapping,
    SectionType,
} from "./repeatable-mapper";

const CONTAINER_TIMEOUT = 3000;

interface SectionResult {
    type: SectionType;
    required: number;
    existing: number;
    added: number;
    complete: boolean;
}

const addContainerAndWait = (
    section: RepeatableSection,
    previousCount: number,
): Promise<boolean> =>
    new Promise((resolve) => {
        const finish = (success: boolean): void => {
            observer.disconnect();
            clearTimeout(timer);
            resolve(success);
        };

        const checkGrowth = (): void => {
            const currentCount =
                getRepeatableContainers(section).length;

            if (currentCount > previousCount) {
                finish(true);
            }
        };

        const observer = new MutationObserver(checkGrowth);

        const timer = setTimeout(
            () => finish(false),
            CONTAINER_TIMEOUT,
        );

        observer.observe(section.root, {
            childList: true,
            subtree: true,
            attributes: true,
            characterData: true,
        });

        section.addButton.click();

        checkGrowth();
    });

const findCurrentSection = (
    section: RepeatableSection,
): RepeatableSection | undefined =>
    detectRepeatableSections(section.root).find(
        (candidate) =>
            candidate.type === section.type &&
            candidate.root === section.root,
    );

const createMissingContainers = async (
    section: RepeatableSection,
    required: number,
): Promise<number> => {
    let existing = getRepeatableContainers(section).length;

    while (existing < required) {
        const currentSection = findCurrentSection(section);

        if (!currentSection) {
            return existing;
        }

        const created = await addContainerAndWait(
            currentSection,
            existing,
        );

        // The portal can remove a new row before the observer's promise resumes.
        const currentCount = getRepeatableContainers(section).length;
        if (!created || currentCount <= existing) {
            return currentCount;
        }

        existing = currentCount;
    }

    return existing;
};

export const prepareRepeatableSections = async (
    mappings: Record<SectionType, FieldMapping[]>,
): Promise<SectionResult[]> => {
    const sections = detectRepeatableSections();
    const results: SectionResult[] = [];

    for (const section of sections) {
        const required = mappings[section.type].length;

        const existing =
            getRepeatableContainers(section).length;

        const total = await createMissingContainers(
            section,
            required,
        );

        results.push({
            type: section.type,
            required,
            existing,
            added: Math.max(0, total - existing),
            complete: total >= required,
        });
    }

    return results;
};
