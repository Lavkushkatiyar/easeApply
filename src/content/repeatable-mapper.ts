import type {
    CertificationEntry, EducationEntry, ExperienceEntry, ProjectEntry, UserProfile,
} from "../profile/profile.types";

import type { DetectedField } from "./field-detector";
import { matchAlias, type FieldKey, } from "./field-aliases";

import { normalizeText, cleanQuery } from "../utils/utils";
export type FieldMapping = Partial<Record<FieldKey, string>>;

export type SectionType =
    | "education"
    | "experience"
    | "projects"
    | "certifications";

export type FieldRecognizer = (label: string) => FieldKey | undefined;

const sectionAliases: Record<
    SectionType,
    Record<string, FieldKey>
> = {
    education: {
        "start date": "educationStart",
        "end date": "educationEnd",
        "from": "educationStart",
        "to": "educationEnd",
        "name": "university",
    },

    experience: {
        "start date": "employmentStart",
        "end date": "employmentEnd",
        "from": "employmentStart",
        "to": "employmentEnd",
        "title": "jobTitle",
        "description": "responsibilities",
        "location": "employmentLocation",
        "city": "employmentLocation",
        "work location": "employmentLocation",
        "workplace location": "employmentLocation",
    },

    projects: {
        "name": "projectTitle",
        "title": "projectTitle",
        "description": "projectDescription",
        "start date": "projectStart",
        "end date": "projectEnd",
        "from": "projectStart",
        "to": "projectEnd",
        "technologies": "projectTechnologies",
        "github": "projectGithub",
        "url": "projectLiveUrl",
    },

    certifications: {
        "name": "certificationName",
        "title": "certificationName",
        "issuer": "certificationIssuer",
        "issue date": "certificationIssueDate",
        "expiry date": "certificationExpiryDate",
    },
};
const hasEntryData = (mapping: FieldMapping): boolean =>
    Object.values(mapping).some(
        (value) => Boolean(value?.trim()),
    );

export const createEducationMapping = (entry: EducationEntry): FieldMapping => ({
    university: entry.institution,
    degree: entry.degree,
    degreeName: entry.degreeName,
    fieldOfStudy: entry.fieldOfStudy,
    educationStart: entry.startDate,
    educationEnd: entry.endDate,
    cgpa: entry.cgpa,
    courseDuration: entry.courseDurationYears,
});

export const createExperienceMapping = (entry: ExperienceEntry): FieldMapping => ({
    company: entry.company,
    jobTitle: entry.jobTitle,
    employmentLocation: entry.location,
    employmentStart: entry.startDate,
    employmentEnd: entry.current ? undefined : entry.endDate,
    responsibilities: entry.responsibilities.join("\n"),
});

export const createProjectMapping = (entry: ProjectEntry): FieldMapping => ({
    projectTitle: entry.title,
    projectDescription: entry.description,
    projectTechnologies: entry.technologies.join(", "),
    projectGithub: entry.githubUrl,
    projectLiveUrl: entry.liveUrl,
    projectStart: entry.startDate,
    projectEnd: entry.endDate,
});

export const createCertificationMapping = (entry: CertificationEntry): FieldMapping => ({
    certificationName: entry.name,
    certificationIssuer: entry.issuer,
    certificationIssueDate: entry.issueDate,
    certificationExpiryDate: entry.expiryDate,
    certificationCredentialId: entry.credentialId,
    certificationCredentialUrl: entry.credentialUrl,
});

export const createRepeatableMappings = (
    profile: UserProfile,
): Record<SectionType, FieldMapping[]> => ({
    education: profile.education.map(createEducationMapping).filter(hasEntryData),

    experience: profile.experience.map(createExperienceMapping).filter(hasEntryData),

    projects: profile.projects.map(createProjectMapping).filter(hasEntryData),

    certifications: profile.certifications.map(createCertificationMapping).filter(hasEntryData),
});

function dateGroupLabel(group: Element): string {
    const label = group.getAttribute("aria-label") || group.querySelector?.(":scope > legend")?.textContent || "";
    return /^(from|to|start|end)( date)?$/.test(normalizeText(label)) ? label : "";
}

// Some layouts put the record number on the input ID only, e.g.
// workExperience-2--startDate-dateSectionMonth-input.
function workdayRecord(element: DetectedField["element"]) {
    const row = element.closest('[data-automation-id^="workExperience-"], [data-automation-id^="education-"]');
    const pattern = /^(workExperience|education)-(\d+)(?:--|$)/;
    const match = pattern.exec(element.id) ?? pattern.exec(row?.getAttribute("data-automation-id") ?? "");
    if (!match) return;
    // Generated identifiers can be sparse or zero-based. Only a displayed
    // record number denotes a profile position. Otherwise use form order.
    const name = normalizeText(match[1]);
    const heading = row?.querySelector('legend, h1, h2, h3, h4, h5, h6, [role="heading"]');
    const title = normalizeText(heading?.textContent ?? row?.getAttribute("aria-label") ?? "");
    const number = /^(work experience|education) ([1-9]\d*)$/.exec(title);
    const index = number?.[1] === name ? Number(number[2]) - 1 : undefined;
    return { row, name, index, id: match[2] };
}

export const sectionContainer = (element: DetectedField["element"]): Element | null => {
    const record = workdayRecord(element);
    if (record?.row) return record.row;
    const group = element.closest("fieldset, section, [role=group]");
    if (group && dateGroupLabel(group)) {
        return group.parentElement?.closest("fieldset, section, [role=group]") ?? group;
    }
    return group ??
        element.closest("form") ?? element.parentElement;
}
export const getRecordIdentity = (
    element: DetectedField["element"],
): Element | string | null => {
    const record = workdayRecord(element);

    return record?.row ?? record?.id ?? sectionContainer(element);
};
export function sectionName(element: DetectedField["element"]): string {
    const record = workdayRecord(element);
    if (record) return record.name;
    const container = sectionContainer(element);
    if (!container) return "";
    const title = container.getAttribute("aria-label");
    if (title) return normalizeText(title);
    const headings = container.querySelectorAll(":scope > :is(legend,h1,h2,h3,h4,h5,h6)");
    const preceding = Array.from(headings).filter(heading =>
        heading.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING,
    );
    return normalizeText(preceding.at(-1)?.textContent ?? "");
}

export const getSectionType = (element: DetectedField["element"]): SectionType | undefined => {
    const name = sectionName(element).replace(/ \d+$/, "");
    if (/^(education|education history|educational qualifications?)$/.test(name)) return "education";
    if (/^(work experience|professional experience|employment history|experience)$/.test(name)) return "experience";
    if (/^(projects?|personal projects?|professional projects?)$/.test(name)) return "projects";
    if (/^(certifications?|licenses and certifications?)$/.test(name)) return "certifications";
}

export const getFieldKey = (
    label: string,
    section?: SectionType,
    recognize?: FieldRecognizer,
): FieldKey | undefined => {
    if (!label) return undefined;
    const query = cleanQuery(label);
    const aliases = section && sectionAliases[section];
    if (aliases && Object.hasOwn(aliases, query)) return aliases[query];
    return matchAlias(label) ?? recognize?.(label);
}

export const mapRepeatableFields = (
    fields: DetectedField[],
    mappings: Record<SectionType, FieldMapping[]>,
    labelFor: (field: DetectedField) => string,
    recognize: FieldRecognizer,
): Map<DetectedField, string | undefined> => {
    const values = new Map<DetectedField, string | undefined>();
    const forms = new Map<Element | Document, Map<SectionType, Map<Element | string, number>>>();

    for (const field of fields) {
        const section = getSectionType(field.element);
        const container = sectionContainer(field.element);
        if (!section || !container) continue;

        const entries = mappings[section];
        const key = getFieldKey(labelFor(field), section, recognize);
        if (!key || !entries.length || !Object.hasOwn(entries[0], key)) continue;

        const form = field.element.closest("form") ?? field.element.ownerDocument;
        const formSections = forms.get(form) ?? new Map<SectionType, Map<Element | string, number>>();
        forms.set(form, formSections);
        const groups = formSections.get(section) ?? new Map<Element | string, number>();
        formSections.set(section, groups);
        const record = workdayRecord(field.element);
        const identity = getRecordIdentity(field.element) ?? container;
        const index = groups.get(identity) ?? record?.index ?? groups.size;
        groups.set(identity, index);
        values.set(field, entries[index]?.[key]);
    }

    return values;
}
