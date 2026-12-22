import { z } from "zod";
import type { ApplicationDetails } from "../content/application-details";
import type { DraftFillRequest, ExtensionResponse } from "../content/messages";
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

export function autofillDraftQuestions({ application, fields }: ExtensionResponse): string[] {
    if (!application?.company || !application.title) return [];
    return fields?.flatMap(({ filled, draftQuestion, draftFillAvailable }) =>
        !filled && draftQuestion && draftFillAvailable ? [draftQuestion] : [],
    ) ?? [];
}

export async function autofillApplicationDrafts(
    provider: ApplicationDraftProvider,
    application: ApplicationDetails,
    questions: string[],
    signal: AbortSignal,
    fillDraft: (draft: DraftFillRequest) => Promise<ExtensionResponse>,
) {
    let review: ExtensionResponse | undefined;
    let inserted = 0;
    const notices: string[] = [];
    const { companySummary, roleSummary } = application;

    for (const question of questions) {
        if (signal.aborted) break;
        try {
            const answer = await draftApplicationAnswer(provider, { application, question, companySummary, roleSummary });
            if (signal.aborted) break;
            const response = await fillDraft({ application, question, answer });
            if (response.error || !response.fields) {
                notices.push(response.error ?? "Could not insert the draft.");
                continue;
            }
            review = response;
            inserted += response.filledCount ?? 0;
        } catch (error) {
            if (!signal.aborted) notices.push(error instanceof Error && !(error instanceof z.ZodError)
                ? error.message : "Could not generate an application answer.");
        }
    }

    if (inserted) notices.push("Draft inserted. Review it on Wellfound.");
    return { review, notices };
}
