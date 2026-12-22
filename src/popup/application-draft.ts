import { z } from "zod";
import type { ApplicationDetails } from "../content/application-details";
import { getProfile } from "../storage/profile-storage";
import { normalizeText } from "../utils/utils";
import { buildApplicantContext, type ApplicantContext } from "./applicant-context";


export interface ApplicationDraftInput {
    application: ApplicationDetails;
    question: string;
    companySummary?: string;
    roleSummary?: string;
}
export interface ApplicationDraftRequest extends ApplicationDraftInput {
    includeApplicantExample?: true;
    applicantContext?: ApplicantContext;
}

export interface ApplicationDraftProvider {
    callDraftTool(input: ApplicationDraftRequest): Promise<unknown>;
}

export const applicationDraftSchema = z.object({
    answer: z.string().trim().min(1),
    usedApplicantContext: z.boolean().optional(),
});

function selectApplicantExample(context: ApplicantContext, role: string): string | undefined {
    const roleTerms = new Set(normalizeText(role).split(" "));
    const projects = context.projects.flatMap(project =>
        project.description.split("\n").map(detail => ({
            source: `my ${project.title} project`, detail, keywords: project.technologies.join(" "),
        })),
    );
    const experience = context.experiences.flatMap(entry =>
        entry.responsibilities.map(detail => ({ source: `my ${entry.jobTitle} role`, detail, keywords: "" })),
    );
    const [example] = [...projects, ...experience].map(({ source, detail, keywords }) => {
        const description = detail.trim().replace(/^[•▪●*–—-]+\s*/, "").trim();
        const terms = new Set(normalizeText(`${source} ${description} ${keywords}`).split(" "));
        const score = [...terms].filter(term => term.length > 2 && roleTerms.has(term)).length;
        return { source, description, score };
    }).filter(example => example.description).sort((a, b) => b.score - a.score);

    if (!example) {
        const skills = context.skills.slice(0, 3);
        return skills.length ? `My technical skills include ${new Intl.ListFormat("en").format(skills)}.` : undefined;
    }

    const { source, description } = example;
    const sentence = /[.!?]$/.test(description) ? description : `${description}.`;
    if (/^I\b/.test(sentence)) return sentence;
    if (/^(?:built|developed|designed|created|wrote|implemented|maintained|tested|improved|deployed|worked|led|managed|integrated|automated)\b/i.test(sentence)) {
        return `In ${source}, I ${sentence[0].toLowerCase()}${sentence.slice(1)}`;
    }
    return `One example from ${source}: ${sentence}`;
}

export async function draftApplicationAnswer(
    provider: ApplicationDraftProvider,
    input: ApplicationDraftInput,
): Promise<string> {
    const profile = await getProfile().catch(() => null);
    const role = `${input.application.title} ${input.roleSummary ?? ""}`;
    const applicantContext = profile ? buildApplicantContext(profile, role) : undefined;
    const localExample = applicantContext ? selectApplicantExample(applicantContext, role) : undefined;
    const response = await provider.callDraftTool({
        application: { title: input.application.title, company: input.application.company },
        question: input.question,
        ...(input.companySummary !== undefined && { companySummary: input.companySummary }),
        ...(input.roleSummary !== undefined && { roleSummary: input.roleSummary }),
        ...(applicantContext && { applicantContext }),
        ...(localExample && { includeApplicantExample: true }),
    });
    const { answer, usedApplicantContext } = applicationDraftSchema.parse(response);
    const example = usedApplicantContext ? undefined : localExample;
    const exampleSlot = /\[\[APPLICANT_EXAMPLE\]\](?:[.!?](?=\s|$))?/g;
    let inserted = false;
    const draft = answer.replace(exampleSlot, () => {
        if (!example || inserted) return "";
        inserted = true;
        return example;
    }).trim();
    if (example && !inserted) return [draft, example].filter(Boolean).join("\n\n");
    return applicationDraftSchema.parse({ answer: draft }).answer;
}
