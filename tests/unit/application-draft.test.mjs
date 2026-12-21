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

test("includes saved project and work evidence only when requested", async context => {
  let profileReads = 0;
  globalThis.chrome = { storage: { local: { async get() {
    profileReads++;
    return { userProfile: {
      firstName: "Sam", email: "example@example.com", skills: ["Python"],
      experience: [{ company: "Previous employer", jobTitle: "Developer", responsibilities: ["Built an API"] }],
      projects: [{
        title: "Inventory tracker", description: "Tracked equipment", technologies: ["Python"],
        githubUrl: "https://example.com/private-repo",
      }],
    } };
  } } } };
  context.after(() => { delete globalThis.chrome; });

  const publicInput = { application: draftInput.application, question: draftInput.question };
  const calls = [];
  const provider = { async callDraftTool(input) {
    calls.push(input);
    return { answer: "I would like to work on hospital software." };
  } };

  await draftApplicationAnswer(provider, publicInput);
  assert.equal(profileReads, 0);
  await draftApplicationAnswer(provider, publicInput, { useSavedProfile: true });
  assert.equal(profileReads, 1);
  assert.deepEqual(calls, [publicInput, {
    ...publicInput,
    applicant: {
      skills: ["Python"],
      experience: [{ jobTitle: "Developer", responsibilities: ["Built an API"] }],
      projects: [{ title: "Inventory tracker", description: "Tracked equipment", technologies: ["Python"] }],
    },
  }]);
});
