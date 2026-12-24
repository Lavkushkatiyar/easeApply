import { detectFormFields } from "./field-detector";
import {
    getSectionType,
    getRecordIdentity,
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
        "add education",
        "add another education",
        "add qualification",
    ],

    experience: [
        "add experience",
        "add work experience",
        "add another experience",
        "add employment",
    ],

    projects: [
        "add project",
        "add another project",
    ],

    certifications: [
        "add certification",
        "add another certification",
        "add certificate",
    ],
};

const sectionHeadingAliases: Record<SectionType, string[]> = {
    education: ["education", "qualifications"],
    experience: ["experience", "work experience", "employment"],
    projects: ["projects"],
    certifications: ["certifications", "certificates"],
}



const getButtonLabel = (
    button: HTMLButtonElement,
): string =>
    normalizeText(
        button.getAttribute("aria-label") ||
        button.textContent ||
        "",
    );


const getSectionHeading = (element: Element): string => {
    const references = element.getAttribute("aria-labelledby");

    if (!references?.trim()) return "";

    const heading = references
        .trim()
        .split(/\s+/)
        .map(
            id =>
                element.ownerDocument
                    .getElementById(id)
                    ?.textContent ?? "",
        )
        .join(" ");

    return normalizeText(heading);
};
const getButtonSectionType = (
    button: HTMLButtonElement,
): SectionType | undefined => {
    const section = button.closest("[aria-labelledby]");
    const types = Object.keys(addButtonAliases) as SectionType[];

    if (section) {
        const heading = getSectionHeading(section);

        const type = types.find(type =>
            sectionHeadingAliases[type].includes(heading),
        );

        if (type) return type;
    }

    const label = getButtonLabel(button);

    return types.find(type =>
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
            'button[type="button"], button[data-automation-id="add-button"]',
        ),
    ).filter(isAvailableButton);

    const sections: RepeatableSection[] = [];

    for (const button of buttons) {
        const type = getButtonSectionType(button);

        if (type) {

            sections.push({
                type,
                root: button.closest("[aria-labelledby]") ?? getFormRoot(button),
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
): (Element | string)[] => {
    const containers = detectFormFields(section.root)
        .filter(
            field =>
                getSectionType(field.element) === section.type,
        )
        .map(field => getRecordIdentity(field.element))
        .filter(
            (identity): identity is Element | string =>
                identity !== null,
        );

    return Array.from(new Set(containers));
};