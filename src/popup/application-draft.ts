import { z } from "zod";
import type { ApplicationDetails } from "../content/application-details";
import type { UserProfile } from "../profile/profile.types";


export interface ApplicationDraftInput {
    application: ApplicationDetails;
    question: string;
    companySummary?: string;
    applicant: {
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

export async function draftApplicationAnswer(
    provider: ApplicationDraftProvider,
    input: ApplicationDraftInput,
): Promise<string> {
    const toolArguments = await provider.callDraftTool(input);
    return applicationDraftSchema.parse(toolArguments).answer;
}