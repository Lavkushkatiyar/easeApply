import { z } from "zod";

// Strip extra fields from older clients before constructing the provider request.
export const draftRequestSchema = z.object({
  application: z.object({
    title: z.string().trim().min(1).max(200),
    company: z.string().trim().min(1).max(200),
  }),
  question: z.string().trim().min(1).max(1_000),
  companySummary: z.string().trim().min(1).max(2_000).optional(),
  roleSummary: z.string().trim().min(1).max(2_000).optional(),
  includeApplicantExample: z.boolean().optional(),
});

export const draftResponseSchema = z.strictObject({
  answer: z.string().trim().min(1).max(2_000),
});
