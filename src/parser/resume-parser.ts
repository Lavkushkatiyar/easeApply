import { extractEducation, type EducationItem } from "./education";
import { extractExperience, type ExperienceItem } from "./experience";
import { extractSkills } from "./resume-skills";
import { clean, linesOf } from "./resume-text";

export type ResumeResult = {
    name: string | null;
    email: string | null;
    phone: string | null;
    skills: string[];
    education: EducationItem[];
    experience: ExperienceItem[];
    linkedin: string | null;
    github: string | null;
};

const sectionAliases: Record<string, RegExp> = {
    skills: /^(?:technical\s+)?(?:skills|technical\s+skills|core\s+competencies|technologies|tools\s+&?\s+technologies|skills\s+&?\s+tools)\s*:??$/i,
    experience: /^(?:professional\s+|work\s+)?(?:experience|employment|work\s+history|career\s+history|internships|industry\s+experience)\s*:??$/i,
    education: /^(?:education|academic\s+background|academic\s+qualifications|qualifications|educational\s+background|studies)\s*:??$/i,
    projects: /^(?:selected\s+|key\s+|featured\s+|personal\s+|academic\s+)?projects\s*:??$/i,
    certifications: /^(?:certifications|licenses\s+&?\s+certifications|certificates|courses)\s*:??$/i,
    profiles: /^(?:profiles|links|social\s+links|online\s+presence|contact|contact\s+information)\s*:??$/i,
    summary: /^(?:summary|professional\s+summary|profile|about\s+me|career\s+objective|objective)\s*:??$/i,
    publications: /^(?:publications|research|patents|awards|honors|achievements)\s*:??$/i,
};

function normalizeUrl(value: string, kind: "linkedin" | "github") {
    const match = value.match(new RegExp(`(?:https?:\\/\\/)?(?:www\\.)?${kind}\\.com\\/[a-zA-Z0-9_.-]+(?:\\/[a-zA-Z0-9_.-]+)*`, "i"));
    if (!match) return null;
    const pathWithoutProtocol = match[0].replace(/^https?:\/\//i, "").replace(/^www\./i, "").replace(/[.,;)]+$/, "");
    return `https://${pathWithoutProtocol}`;
}

function extractEmail(text: string) {
    return text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)?.[0]?.toLowerCase() ?? null;
}

function extractPhone(text: string) {
    const candidates = text.match(/(?:\+?\d{1,3}[-.\s]?)?\(?\d{2,4}\)?[-.\s]?\d{3,4}[-.\s]?\d{3,4}/g) ?? [];
    for (const candidate of candidates) {
        const digits = candidate.replace(/\D/g, "");
        if (digits.length >= 8 && digits.length <= 15 && !/^(?:19|20)\d{2}/.test(digits)) {
            return clean(candidate);
        }
    }
    return null;
}

function extractName(lines: string[], email: string | null) {
    const emailIndex = email ? lines.findIndex((line) => line.toLowerCase().includes(email)) : -1;
    const searchLimit = emailIndex >= 0 ? Math.min(emailIndex + 1, 8) : Math.min(lines.length, 8);
    const candidates = lines.slice(0, searchLimit).filter((line) => {
        if (line.length < 3 || line.length > 50) return false;
        if (/[@:/|•*▪●]|\d{3,}/.test(line)) return false;
        if (/resume|curriculum\s+vitae|profile|summary|objective|software|engineer|developer|scientist|manager|intern|full-stack|frontend|backend/i.test(line)) return false;
        return /^[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ .'-]+$/.test(line);
    });
    return candidates.sort((a, b) => b.split(/\s+/).length - a.split(/\s+/).length)[0] ?? (candidates[0] || null);
}

function sectioned(lines: string[]) {
    const sections: Record<string, string[]> = { header: [] };
    let current = "header";
    for (const line of lines) {
        const matched = Object.entries(sectionAliases).find(([, pattern]) => pattern.test(line));
        if (matched) {
            current = matched[0];
            sections[current] ??= [];
            continue;
        }
        sections[current] ??= [];
        sections[current].push(line);
    }
    return sections;
}

export function parseResumeText(text: string): ResumeResult {
    const lines = linesOf(text);
    const normalized = lines.join("\n");
    const email = extractEmail(normalized);
    const phone = extractPhone(normalized);
    const sections = sectioned(lines);
    const linkedin = normalizeUrl(normalized, "linkedin");
    const github = normalizeUrl(normalized, "github");

    return {
        name: extractName(lines, email),
        email,
        phone,
        skills: extractSkills(normalized, sections.skills ?? []),
        education: extractEducation(sections.education ?? lines),
        experience: extractExperience(sections.experience ?? lines),
        linkedin,
        github,
    };
}
