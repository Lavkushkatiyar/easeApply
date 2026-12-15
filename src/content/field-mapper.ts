import type { UserProfile } from "../profile/profile.types";
import type { DetectedField } from "./field-detector";
import { cleanQuery, matchAlias, normalizeText, type FieldKey } from "./field-aliases";

import { eligibleQuestion, type Predictions } from "./recognition";

import { canonicalSkill, skillKey } from "../profile/skills";

export interface MappedField {
  element: DetectedField["element"];
  value: string | HTMLOptionElement[];
}

export const createFieldMapping = (profile: UserProfile): Partial<Record<FieldKey, string>> => {
  const { firstName, lastName, links } = profile;
  const [education] = profile.education;
  const [experience] = profile.experience;
  const current = profile.experience.find(entry => entry.current);
  return {
    firstName,
    lastName,
    fullName: firstName.trim() && lastName.trim() ? `${firstName.trim()} ${lastName.trim()}` : "",
    email: profile.email,
    phone: profile.phone,
    university: education?.institution,
    degree: education?.degree,
    fieldOfStudy: education?.fieldOfStudy,
    educationStart: education?.startDate,
    educationEnd: education?.endDate,
    company: experience?.company,
    jobTitle: experience?.jobTitle,
    employmentStart: experience?.startDate,
    employmentEnd: experience?.current ? undefined : experience?.endDate,
    responsibilities: experience?.responsibilities.join("\n"),
    skills: [...new Map([...profile.skills].map(skill => [skillKey(skill), canonicalSkill(skill)])).values()].join(", "),
    linkedin: links.linkedin,
    github: links.github,
    portfolio: links.portfolio,
    city: profile.city,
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

const sectionName = (element: DetectedField["element"]): string => {
  const group = element.closest("fieldset, section, [role=group]");
  const container = group ?? element.closest("form") ?? element.parentElement;
  if (!container) return "";
  const title = container.getAttribute("aria-label");
  if (title) return normalizeText(title);
  const headings = container.querySelectorAll(":scope > :is(legend,h1,h2,h3,h4,h5,h6)");
  const preceding = Array.from(headings).filter(heading =>
    heading.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING,
  );
  return normalizeText(preceding.at(-1)?.textContent ?? "");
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
  return text?.trim() ?? "";
};

export const unresolvedQuestions = (fields: DetectedField[]): string[] =>
  fields.filter(({ element, type }) =>
    !element.value.trim() && !element.matches(":disabled, [readonly]") &&
    ["text", "textarea", "email", "tel", "url", "select"].includes(type) &&
    element.getClientRects().length > 0,
  ).map(labelFor).filter(text => !matchAlias(text) && eligibleQuestion(text));

const resolveKey = (field: DetectedField, predictions: Predictions): FieldKey | undefined => {
  const text = labelFor(field);
  if (!text) return undefined;
  const section = sectionName(field.element);

  const key = matchAlias(text);
  if (key) return key;

  if (eligibleQuestion(text) && Object.hasOwn(predictions, text)) return predictions[text];

  const date = cleanQuery(text);
  if (date !== "start date" && date !== "end date") return undefined;
  if (/^(education|education history|educational qualifications?)$/.test(section)) {
    return date === "start date" ? "educationStart" : "educationEnd";
  }
  if (/^(work experience|professional experience|employment history|experience)$/.test(section)) {
    return date === "start date" ? "employmentStart" : "employmentEnd";
  }
  return undefined;
};

export const mapFields = (fields: DetectedField[], profile: UserProfile, predictions: Predictions = {}): MappedField[] => {
  const values = createFieldMapping(profile);
  const mapped: MappedField[] = [];
  for (const field of fields) {
    const key = resolveKey(field, predictions);
    if (key === "skills" && field.element instanceof HTMLSelectElement) {
      const savedSkills = new Set([...profile.skills].map(skillKey));
      const matches = Array.from(field.element.options).filter(option =>
        option.value && !option.matches(":disabled") && savedSkills.has(skillKey(option.text)),
      );
      if (matches.length && (field.element.multiple || matches.length === 1)) {
        mapped.push({ element: field.element, value: matches });
      }
      continue;
    }
    if (field.type === "number" && key !== "yearsOfExperience") continue;
    const value = key && values[key];
    if (key === "skills" && (
      field.element.getAttribute("role") === "combobox" ||
      (cleanQuery(labelFor(field)) === "add a skill" && profile.skills.size > 1)
    )) continue;
    if (value?.trim()) mapped.push({ element: field.element, value });
  }
  return mapped;
};
