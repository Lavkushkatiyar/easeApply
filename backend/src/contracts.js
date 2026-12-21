import { z } from "zod";

export const draftRequestSchema = z.strictObject({
  application: z.strictObject({
    title: z.string().trim().min(1).max(200),
    company: z.string().trim().min(1).max(200),
  }),
  question: z.string().trim().min(1).max(1_000),
  companySummary: z.string().trim().min(1).max(2_000).optional(),
  roleSummary: z.string().trim().min(1).max(2_000).optional(),
});

const skillName = z.string().trim().min(1).max(80);

export const draftRequestWithApplicantSchema = draftRequestSchema.extend({
  applicant: z.strictObject({
    skills: z.array(skillName).max(12),
    experience: z.array(z.strictObject({
      jobTitle: z.string().trim().min(1).max(200),
      responsibilities: z.array(z.string().trim().min(1).max(400)).max(4),
    })).max(3),
    projects: z.array(z.strictObject({
      title: z.string().trim().min(1).max(200),
      description: z.string().trim().min(1).max(600),
      technologies: z.array(skillName).max(8),
    })).max(3),
  }).optional(),
});

export const draftResponseSchema = z.strictObject({
  answer: z.string().trim().min(1).max(2_000),
});
