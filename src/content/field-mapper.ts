import type { UserProfile } from "../profile/profile.types";
import { DetectedField } from "./field-detector";
export interface MappedField {
  element: DetectedField["element"];
  value: string;
}

export const createFieldMapping = (
  profile: UserProfile,
): Record<string, string> => {
  return {
    "First name*": profile.firstName,
    "Last name*": profile.lastName,
    "Email address*": profile.email,
    "Phone number": profile.phone,
    Institution: profile.education.institution,
    Degree: profile.education.degree,
    "Start date": profile.education.startDate,
    "End date": profile.education.endDate,
    "field of study": profile.education.fieldOfStudy,
    Company: profile.experience.company,
    "Job title": profile.experience.jobTitle,
    "start date": profile.experience.startDate,
    "end date": profile.experience.endDate,
    Responsibilities: profile.experience.responsibilities.join("\n"),
    "Add a skill": [...profile.skills].join(", "),
    LinkedIn: profile.links.linkedin,
    GitHub: profile.links.github,
    Portfolio: profile.links.portfolio,
  };
};

export const mapFields = (
  fields: DetectedField[],
  profile: UserProfile,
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
};

// function normalizeText(text: string): string {
//     return text
//         .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
//         .toLowerCase()
//         .replace(/[^a-z0-9]+/g, " ")
//         .trim();
// }
