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
}
export interface ApplicationDraftProvider {
    callDraftTool(input: ApplicationDraftInput & { includeApplicantExample?: true }): Promise<unknown>;
}

export const applicationDraftSchema = z.object({
    answer: z.string().trim().min(1),
});

function selectApplicantExample(profile: UserProfile, input: ApplicationDraftInput): string | undefined {
    const roleTerms = new Set(normalizeText(`${input.application.title} ${input.roleSummary ?? ""}`).split(" "));
    const projects = profile.projects.filter(project => project.title.trim()).flatMap(project =>
        project.description.split("\n").map(detail => ({
            source: `my ${project.title.trim()} project`, detail, keywords: project.technologies.join(" "),
        })),
    );
    const experience = profile.experience.filter(entry => entry.jobTitle.trim()).flatMap(entry =>
        entry.responsibilities.map(detail => ({ source: `my ${entry.jobTitle.trim()} role`, detail, keywords: "" })),
    );
    const [example] = [...projects, ...experience].map(({ source, detail, keywords }) => {
        const description = detail.trim().replace(/^[•▪●*–—-]+\s*/, "").trim();
        const terms = new Set(normalizeText(`${source} ${description} ${keywords}`).split(" "));
        const score = [...terms].filter(term => term.length > 2 && roleTerms.has(term)).length;
        return { source, description, score };
    }).filter(example => example.description).sort((a, b) => b.score - a.score);

    if (!example) {
        const skills = [...profile.skills].map(skill => skill.trim()).filter(Boolean).slice(0, 3);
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
    const example = profile ? selectApplicantExample(profile, input) : undefined;
    const response = await provider.callDraftTool({
        application: { title: input.application.title, company: input.application.company },
        question: input.question,
        ...(input.companySummary !== undefined && { companySummary: input.companySummary }),
        ...(input.roleSummary !== undefined && { roleSummary: input.roleSummary }),
        ...(example && { includeApplicantExample: true }),
    });
    const { answer } = applicationDraftSchema.parse(response);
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
