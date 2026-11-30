


import type { UserProfile } from "../profile/profile.types";
import { DetectedField } from "./field-detector";
export interface MappedField {
    element: DetectedField["element"];
    value: string;
}

export const createFieldMapping = (
    profile: UserProfile
): Record<string, string> => {
    return {
        "Legal First name *": profile.firstName,
        "Legal Last Name *": profile.lastName,
        "Email *": profile.email,
        "Mobile Phone Number *": profile.phone,
        "Most Recent Company": profile.experience.company,
        "Most Recent Position Title": profile.experience.jobTitle,
        "Responsibilities": profile.experience.responsibilities.join("\n"),

    };
}


export const mapFields = (
    fields: DetectedField[],
    profile: UserProfile
): MappedField[] => {
    const fieldMapping = createFieldMapping(profile);
    const mappedFields: MappedField[] = [];

    fields.forEach((field) => {
        const value = fieldMapping[field.label];

        if (typeof value !== "string" || !value.trim()) {
            return;
        }

        mappedFields.push({
            element: field.element,
            value,
        });
    });

    return mappedFields;
}

// function normalizeText(text: string): string {
//     return text
//         .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
//         .toLowerCase()
//         .replace(/[^a-z0-9]+/g, " ")
//         .trim();
// }