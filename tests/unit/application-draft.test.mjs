import assert from "node:assert/strict";
import test from "node:test";
import { ZodError } from "zod";
import { draftApplicationAnswer } from "../../src/popup/application-draft.ts";

const draftInput = {
  application: { title: "Backend Intern", company: "EaseOps" },
  question: "What interests you about working for this company?",
  companySummary: "EaseOps builds software for hospital operations.",
  applicant: { skills: ["Python"], experience: [], projects: [] },
};

test("sends the application context and returns the validated draft", async () => {
  const answer = "I'd like to use my Python skills to build tools for hospital operations.";
  const mockProvider = {
    async callDraftTool(input) {
      assert.deepEqual(input, draftInput);
      return { answer: `  ${answer}\n` };
    },
  };

  assert.equal(await draftApplicationAnswer(mockProvider, draftInput), answer);
});

test("rejects blank or malformed tool arguments", async () => {
  for (const toolArguments of [{ answer: " \n" }, { answer: 42 }]) {
    const mockProvider = { async callDraftTool() { return toolArguments; } };
    await assert.rejects(draftApplicationAnswer(mockProvider, draftInput), ZodError);
  }
});
