import { dateControl, dateValue } from "./date-controls";
import type { UserProfile } from "../profile/profile.types";
import type { DetectedField } from "./field-detector";
import { matchAlias, type FieldKey } from "./field-aliases";
import { cleanQuery } from "../utils/utils";

import {getSectionType} from "./repeatable-mapper";
import { eligibleQuestion, type Predictions } from "./recognition";

import { uniqueSkills } from "../profile/skills";
import {
  createRepeatableMappings, dateGroupLabel, getFieldKey, mapRepeatableFields, sectionName, type FieldMapping,
} from "./repeatable-mapper";

export interface MappedField {
  element: DetectedField["element"];
  value: string | { skills: string[] };
}

export const createFieldMapping = (
  profile: UserProfile,
  repeatable = createRepeatableMappings(profile),
): FieldMapping => {
  const { firstName, lastName, links } = profile;
  const current = profile.experience.find(entry => entry.current);
  return {
    firstName,
    lastName,
    fullName: firstName.trim() && lastName.trim() ? `${firstName.trim()} ${lastName.trim()}` : "",
    email: profile.email,
    phone: profile.phone,
    ...repeatable.education[0],
    ...repeatable.experience[0],
    ...repeatable.projects[0],
    ...repeatable.certifications[0],
    skills: uniqueSkills(profile.skills).join(", "),
    linkedin: links.linkedin,
    github: links.github,
    portfolio: links.portfolio,
    leetcode: links.leetcode,
    city: profile.city,
    address: profile.address,
    region: profile.region,
    country: profile.country,
    postalCode: profile.postalCode,
    availableStartDate: profile.availableStartDate,
    noticePeriod: profile.noticePeriod,
    yearsOfExperience: profile.yearsOfExperience,
    currentCompany: current?.company,
    currentJobTitle: current?.jobTitle,
  };
};

const labelFor = (field: DetectedField): string => {
  const { element, label, name, id, placeholder } = field;
  const section = sectionName(element);
  if (/\b(references?|referees?|emergency|dependents?|referrals?|recruiter|manager)\b/.test(section)) {
    return "";
  }

  // A specific visible question must never fall back to a generic technical name.
  const text = [label, element.getAttribute("aria-label"), placeholder, name, id]
    .find(value => value?.trim());
  if (text && /^(month|year|mm|yyyy)$/i.test(text.trim())) {
    const group = element.closest("fieldset, [role=group]");
    if (group && dateGroupLabel(group)) return dateGroupLabel(group) + " " + text;
  }
  return text?.trim() ?? "";
};

export const unresolvedQuestions = (fields: DetectedField[]): string[] =>
  fields.filter(({ element, type }) =>
    !element.value.trim() && !element.matches(":disabled, [readonly]") &&
    ["text", "textarea", "email", "tel", "url", "select"].includes(type) &&
    element.getClientRects().length > 0,
  ).map(labelFor).filter(text => !matchAlias(text) && eligibleQuestion(text));

export const mapFields = (fields: DetectedField[], profile: UserProfile, predictions: Predictions = {}): MappedField[] => {
  const repeatableMappings = createRepeatableMappings(profile);
  const values = createFieldMapping(profile, repeatableMappings);
  const recognize = (label: string): FieldKey | undefined =>
    eligibleQuestion(label) && Object.hasOwn(predictions, label) ? predictions[label] : undefined;

  const canonical = (field: DetectedField) => {
    const label = labelFor(field);
    return dateControl(field, label)?.canonical ?? label;
  };
  const repeatable = mapRepeatableFields(fields, repeatableMappings, canonical, recognize);
  const skills = uniqueSkills(profile.skills);
  const mapped: MappedField[] = [];
  for (const field of fields) {
    const section = getSectionType(field.element);
    if (section && !repeatable.has(field)) continue;
    const label = labelFor(field);
    const key = getFieldKey(canonical(field), section, recognize);
    if (key === "skills" && (field.isCombobox || field.element instanceof HTMLSelectElement)) {
      if (skills.length) mapped.push({ element: field.element, value: { skills } });
      continue;
    }
    const format = dateControl(field, label)?.format;
    if (field.type === "number" && format !== "year" && format !== "month" && !["yearsOfExperience", "cgpa", "courseDuration"].includes(key ?? "")) continue;
    const source = section ? repeatable.get(field) : key && values[key];
    const value = source && dateValue(field, label, source);
    if (key === "skills" && cleanQuery(label) === "add a skill" && skills.length > 1) continue;
    if (value?.trim()) mapped.push({ element: field.element, value });
  }
  return mapped;
};
