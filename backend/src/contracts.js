import { z } from "zod";

const shortText = z.string().trim().min(1).max(200);
const evidenceText = z.string().trim().min(1).max(400);
const technologyName = z.string().trim().min(1).max(80);
const savedDate = z.string().trim().regex(/^\d{4}(?:-(?:0[1-9]|1[0-2])(?:-(?:0[1-9]|[12]\d|3[01]))?)?$/);
const socialUrl = z.string().trim().max(2_048).refine(value => {
  if (!URL.canParse(value)) return false;
  const url = new URL(value);
  return ["http:", "https:"].includes(url.protocol) && !url.username && !url.password;
});

const applicantContextSchema = z.object({
  achievements: z.array(z.object({
    text: evidenceText,
    source: z.object({ kind: z.enum(["experience", "project"]), title: shortText }),
  })).max(4),
  experiences: z.array(z.object({
    jobTitle: shortText,
    company: shortText.optional(),
    startDate: savedDate.optional(),
    endDate: savedDate.optional(),
    current: z.boolean().optional(),
    responsibilities: z.array(evidenceText).max(4),
  })).max(3),
  projects: z.array(z.object({
    title: shortText,
    description: z.string().trim().min(1).max(600),
    technologies: z.array(technologyName).max(8),
    startDate: savedDate.optional(),
    endDate: savedDate.optional(),
  })).max(3),
  skills: z.array(technologyName).max(12),
  socialLinks: z.object({
    linkedin: socialUrl.optional(),
    github: socialUrl.optional(),
    portfolio: socialUrl.optional(),
    leetcode: socialUrl.optional(),
  }).optional(),
});

// Strip extra fields from older clients before constructing the provider request.
export const draftRequestSchema = z.object({
  application: z.object({
    title: z.string().trim().min(1).max(200),
    company: z.string().trim().min(1).max(200),
  }),
  question: z.string().trim().min(1).max(1_000),
  companySummary: z.string().trim().min(1).max(2_000).optional(),
  roleSummary: z.string().trim().min(1).max(2_000).optional(),
  applicantContext: applicantContextSchema.optional(),
  includeApplicantExample: z.boolean().optional(),
});

export const draftResponseSchema = z.strictObject({
  answer: z.string().trim().min(1).max(2_000),
});
