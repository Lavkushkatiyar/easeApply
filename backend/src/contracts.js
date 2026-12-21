import { z } from "zod";

export const draftRequestSchema = z.strictObject({
  application: z.strictObject({
    title: z.string().trim().min(1).max(200),
    company: z.string().trim().min(1).max(200),
  }),
  question: z.string().trim().min(1).max(1_000),
  companySummary: z.string().trim().min(1).max(2_000).optional(),
});

export const draftResponseSchema = z.strictObject({
  answer: z.string().trim().min(1).max(2_000),
});
