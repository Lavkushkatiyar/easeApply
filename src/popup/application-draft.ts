import { z } from "zod";
import type { ApplicationDetails } from "../content/application-details";
import type { UserProfile } from "../profile/profile.types";
import { getProfile } from "../storage/profile-storage";
import { normalizeText } from "../utils/utils";


export interface ApplicationDraftInput {
    application: ApplicationDetails;
    question: string;
    companySummary?: string;
    roleSummary?: string;
    applicant?: {
        skills: string[];
        experience: Pick<UserProfile["experience"][number], "jobTitle" | "responsibilities">[];
        projects: Pick<UserProfile["projects"][number], "title" | "description" | "technologies">[];
    };
}
export interface ApplicationDraftProvider {
    callDraftTool(input: ApplicationDraftInput): Promise<unknown>;
}

export const applicationDraftSchema = z.object({
    answer: z.string().trim().min(1),
});

function selectApplicantContext(profile: UserProfile, input: ApplicationDraftInput): ApplicationDraftInput["applicant"] {
    const roleTerms = new Set(normalizeText(`${input.application.title} ${input.roleSummary ?? ""}`).split(" "));
    const relevance = (text: string) => [...new Set(normalizeText(text).split(" "))]
        .filter(term => term.length > 2 && roleTerms.has(term)).length;
    const experience = profile.experience.map(({ jobTitle, responsibilities }) => ({
        jobTitle: jobTitle.trim().slice(0, 200),
        responsibilities: responsibilities.map(item => item.trim().slice(0, 400)).filter(Boolean).slice(0, 4),
    })).filter(({ jobTitle, responsibilities }) => jobTitle && responsibilities.length);
    const projects = profile.projects.map(({ title, description, technologies }) => ({
        title: title.trim().slice(0, 200),
        description: description.trim().slice(0, 600),
        technologies: technologies.map(technology => technology.trim().slice(0, 80)).filter(Boolean).slice(0, 8),
    })).filter(({ title, description }) => title && description);

    return {
        skills: [...profile.skills].map(skill => skill.trim().slice(0, 80)).filter(Boolean).slice(0, 12),
        experience: experience.sort((a, b) =>
            relevance(`${b.jobTitle} ${b.responsibilities.join(" ")}`) -
            relevance(`${a.jobTitle} ${a.responsibilities.join(" ")}`),
        ).slice(0, 3),
        projects: projects.sort((a, b) =>
            relevance(`${b.title} ${b.description} ${b.technologies.join(" ")}`) -
            relevance(`${a.title} ${a.description} ${a.technologies.join(" ")}`),
        ).slice(0, 3),
    };
}

export async function draftApplicationAnswer(
    provider: ApplicationDraftProvider,
    input: ApplicationDraftInput,
    { useSavedProfile = false } = {},
): Promise<string> {
    const profile = useSavedProfile && !input.applicant ? await getProfile() : null;
    const draftInput = profile ? { ...input, applicant: selectApplicantContext(profile, input) } : input;
    const toolArguments = await provider.callDraftTool(draftInput);
    return applicationDraftSchema.parse(toolArguments).answer;
}
