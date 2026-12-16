import { detectFormFields } from "./field-detector";

import {
    getSectionType,
    sectionContainer,
    type SectionType,
} from "./repeatable-mapper";

import { normalizeText } from "../utils/utils";

export interface RepeatableSection {
    type: SectionType;
    root: Element | Document;
    addButton: HTMLButtonElement;
}

const addButtonAliases: Record<SectionType, string[]> = {
    education: [
        "add another",
        "add education",
        "add another education",
        "add qualification",
    ],

    experience: [
        "add another",
        "add experience",
        "add work experience",
        "add another experience",
        "add employment",
    ],

    projects: [
        "add another",
        "add project",
        "add another project",
    ],

    certifications: [
        "add another",
        "add certification",
        "add another certification",
        "add certificate",
    ],
};

const getButtonLabel = (
    button: HTMLButtonElement,
): string =>
    normalizeText(
        button.getAttribute("aria-label") ||
        button.textContent ||
        "",
    );

const getButtonSectionType = (
    button: HTMLButtonElement,
): SectionType | undefined => {
    const label = getButtonLabel(button);

    return (
        Object.keys(addButtonAliases) as SectionType[]
    ).find((type) =>
        addButtonAliases[type].includes(label),
    );
};

const isAvailableButton = (
    button: HTMLButtonElement,
): boolean =>
    button.isConnected &&
    !button.matches(":disabled") &&
    button.getAttribute("aria-disabled") !== "true" &&
    button.getClientRects().length > 0;

const getFormRoot = (
    element: Element,
): Element | Document =>
    element.closest("form") ?? element.ownerDocument;

export const detectRepeatableSections = (
    root: ParentNode = document,
): RepeatableSection[] => {
    const buttons = Array.from(
        root.querySelectorAll<HTMLButtonElement>(
            'button[type="button"]',
        ),
    ).filter(isAvailableButton);

    const sections: RepeatableSection[] = [];

    for (const button of buttons) {
        const type = getButtonSectionType(button);

        if (type) {
            sections.push({
                type,
                root: getFormRoot(button),
                addButton: button,
            });
        }
    }

    return sections.filter(
        (section) =>
            sections.filter(
                (candidate) =>
                    candidate.root === section.root &&
                    candidate.type === section.type,
            ).length === 1,
    );
};

export const getRepeatableContainers = (
    section: RepeatableSection,
): Element[] => {
    const containers = detectFormFields(section.root)
        .filter(
            (field) =>
                getFormRoot(field.element) === section.root &&
                getSectionType(field.element) === section.type,
        )
        .map((field) => sectionContainer(field.element))
        .filter(
            (container): container is Element =>
                container !== null,
        );

    return Array.from(new Set(containers));
};