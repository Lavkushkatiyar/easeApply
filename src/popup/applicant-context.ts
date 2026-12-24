import type { UserProfile } from "../profile/profile.types";
import { normalizeText } from "../utils/utils";

interface ApplicantDates {
    startDate?: string;
    endDate?: string;
}

export interface ApplicantContext {
    achievements: Array<{
        text: string;
        source: { kind: "experience" | "project"; title: string };
    }>;
    experiences: Array<ApplicantDates & { jobTitle: string; company?: string; location?: string; current?: boolean; responsibilities: string[] }>;
    projects: Array<ApplicantDates & { title: string; description: string; technologies: string[] }>;
    skills: string[];
    socialLinks?: Partial<UserProfile["links"]>;
}

const measuredOutcome = /\b\d+(?:[.,]\d+)*(?:\s*(?:%|×|x\b)|\+?\s+(?:tests?|users?|customers?|requests?|records?|hours?|minutes?|seconds?|ms|endpoints?|systems?|services?|projects?|deployments?)\b)/i;

const cleanEvidence = (text: string, maxLength: number): string =>
    text.trim().replace(/^[•▪●*–—-]+\s*/, "").slice(0, maxLength).trim();

const readDate = (value = ""): string | undefined => {
    const date = value.trim();
    return /^\d{4}(?:-(?:0[1-9]|1[0-2])(?:-(?:0[1-9]|[12]\d|3[01]))?)?$/.test(date) ? date : undefined;
};

function applicantDates(start: string, end: string): ApplicantDates {
    const startDate = readDate(start);
    const endDate = readDate(end);
    return { ...(startDate && { startDate }), ...(endDate && { endDate }) };
}

function readSocialLinks(links: UserProfile["links"]): Partial<UserProfile["links"]> {
    const socialLinks: Partial<UserProfile["links"]> = {};
    for (const key of ["linkedin", "github", "portfolio", "leetcode"] as const) {
        const value = links[key].trim();
        if (value.length > 2_048) continue;

        try {
            const url = new URL(value);
            if (["http:", "https:"].includes(url.protocol) && !url.username && !url.password) {
                socialLinks[key] = value;
            }
        } catch {
            // Ignore blank or malformed saved links.
        }
    }
    return socialLinks;
}

export function buildApplicantContext(profile: UserProfile, role: string): ApplicantContext {
    const roleTerms = new Set(normalizeText(role).split(" ").filter(term => term.length > 2));
    const relevance = (text: string) => [...new Set(normalizeText(text).split(" "))]
        .filter(term => roleTerms.has(term)).length;

    const experiences = profile.experience.map(({ jobTitle, company, location, responsibilities, startDate, endDate, current }) => ({
        jobTitle: cleanEvidence(jobTitle, 200),
        company: cleanEvidence(company, 200) || undefined,
        location: cleanEvidence(location, 200) || undefined,
        ...applicantDates(startDate, current ? "" : endDate),
        ...(current && { current }),
        responsibilities: responsibilities.map(item => cleanEvidence(item, 400)).filter(Boolean)
            .sort((a, b) => relevance(b) - relevance(a)).slice(0, 4),
    })).filter(entry => entry.jobTitle && entry.responsibilities.length)
        .map(entry => ({ entry, score: relevance(`${entry.jobTitle} ${entry.responsibilities.join(" ")}`) }))
        .sort((a, b) => b.score - a.score).slice(0, 3).map(({ entry }) => entry);

    const projects = profile.projects.map(({ title, description, technologies, startDate, endDate }) => ({
        title: cleanEvidence(title, 200),
        description: cleanEvidence(description, 600),
        technologies: technologies.map(technology => cleanEvidence(technology, 80)).filter(Boolean).slice(0, 8),
        ...applicantDates(startDate, endDate),
    })).filter(project => project.title && project.description)
        .map(project => ({
            project,
            score: relevance(`${project.title} ${project.description} ${project.technologies.join(" ")}`),
        })).sort((a, b) => b.score - a.score).slice(0, 3).map(({ project }) => project);

    const candidates: ApplicantContext["achievements"] = [
        ...experiences.flatMap(entry => entry.responsibilities.map(text => ({
            text, source: { kind: "experience" as const, title: entry.jobTitle },
        }))),
        ...projects.flatMap(project => project.description.split("\n").map(detail => ({
            text: cleanEvidence(detail, 400), source: { kind: "project" as const, title: project.title },
        }))),
    ];
    const achievements = candidates.filter(({ text }) => measuredOutcome.test(text))
        .filter(({ text }, index, all) => all.findIndex(candidate => candidate.text === text) === index)
        .sort((a, b) => relevance(b.text) - relevance(a.text)).slice(0, 4);
    const skills = [...profile.skills].map(skill => cleanEvidence(skill, 80)).filter(Boolean)
        .sort((a, b) => relevance(b) - relevance(a)).slice(0, 12);

    const socialLinks = readSocialLinks(profile.links);
    return { achievements, experiences, projects, skills, ...(Object.keys(socialLinks).length && { socialLinks }) };
}
