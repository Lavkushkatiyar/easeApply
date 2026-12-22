import { z } from "zod";
import type { ApplicationDetails } from "../content/application-details";
import { getProfile } from "../storage/profile-storage";
import { buildApplicantContext, type ApplicantContext } from "./applicant-context";


export interface ApplicationDraftInput {
    application: ApplicationDetails;
    question: string;
    companySummary?: string;
    roleSummary?: string;
}
export interface ApplicationDraftRequest extends ApplicationDraftInput {
    applicantContext?: ApplicantContext;
}

export interface ApplicationDraftProvider {
    callDraftTool(input: ApplicationDraftRequest): Promise<unknown>;
}

export const applicationDraftSchema = z.object({
    answer: z.string().trim().min(1),
    usedApplicantContext: z.boolean().optional(),
});

export async function draftApplicationAnswer(
    provider: ApplicationDraftProvider,
    input: ApplicationDraftInput,
): Promise<string> {
    const profile = await getProfile().catch(() => null);
    const role = `${input.application.title} ${input.roleSummary ?? ""}`;
    const applicantContext = profile ? buildApplicantContext(profile, role) : undefined;
    const response = await provider.callDraftTool({
        application: { title: input.application.title, company: input.application.company },
        question: input.question,
        ...(input.companySummary !== undefined && { companySummary: input.companySummary }),
        ...(input.roleSummary !== undefined && { roleSummary: input.roleSummary }),
        ...(applicantContext && { applicantContext }),
    });
    return applicationDraftSchema.parse(response).answer;
}
