import { z } from "zod";
import type { ApplicationDetails } from "../content/application-details";
import type { UserProfile } from "../profile/profile.types";
import { getProfile } from "../storage/profile-storage";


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

function selectApplicantContext(profile: UserProfile): ApplicationDraftInput["applicant"] {
    return {
        skills: [...profile.skills].map(skill => skill.trim().slice(0, 80)).filter(Boolean).slice(0, 12),
        experience: profile.experience.map(({ jobTitle, responsibilities }) => ({
            jobTitle: jobTitle.trim().slice(0, 200),
            responsibilities: responsibilities.map(item => item.trim().slice(0, 400)).filter(Boolean).slice(0, 4),
        })).filter(({ jobTitle, responsibilities }) => jobTitle && responsibilities.length).slice(0, 3),
        projects: profile.projects.map(({ title, description, technologies }) => ({
            title: title.trim().slice(0, 200),
            description: description.trim().slice(0, 600),
            technologies: technologies.map(technology => technology.trim().slice(0, 80)).filter(Boolean).slice(0, 8),
        })).filter(({ title, description }) => title && description).slice(0, 3),
    };
}

export async function draftApplicationAnswer(
    provider: ApplicationDraftProvider,
    input: ApplicationDraftInput,
    { useSavedProfile = false } = {},
): Promise<string> {
    const profile = useSavedProfile && !input.applicant ? await getProfile() : null;
    const draftInput = profile ? { ...input, applicant: selectApplicantContext(profile) } : input;
    const toolArguments = await provider.callDraftTool(draftInput);
    return applicationDraftSchema.parse(toolArguments).answer;
}
