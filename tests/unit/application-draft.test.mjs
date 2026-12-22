import assert from "node:assert/strict";
import test from "node:test";
import { ZodError } from "zod";
import { draftApplicationAnswer } from "../../src/popup/application-draft.ts";
import { createDraftProvider } from "../../src/popup/draft-client.ts";

const draftInput = {
  application: { title: "Backend Intern", company: "EaseOps" },
  question: "What interests you about working for this company?",
  companySummary: "EaseOps builds software for hospital operations.",
  roleSummary: "Build backend APIs for hospital teams.",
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

test("reports invalid draft request fields", async () => {
  const url = "https://drafts.example.com/api/application-drafts";
  const signal = new AbortController().signal;
  const provider = createDraftProvider(url, signal, async () => Response.json({
    code: "INVALID_DRAFT_REQUEST", fields: ["application.title"],
  }, { status: 400 }));
  await assert.rejects(
    draftApplicationAnswer(provider, draftInput),
    /rejected these fields: application\.title/,
  );
});

test("posts profile context to Express and adds the local example when needed", async context => {
  let profileReads = 0;
  const otherProjects = ["Meal planner", "Image gallery", "Calendar"].map(title => ({
    title, description: "Created a mobile layout", technologies: ["CSS"],
  }));
  globalThis.chrome = { storage: { local: { async get() {
    profileReads++;
    return { userProfile: {
      firstName: "Sam", email: "example@example.com", skills: ["Python"],
      links: {
        linkedin: " https://www.linkedin.com/in/example ", github: "https://github.com/example",
        portfolio: "javascript:alert(1)", leetcode: "",
      },
      experience: [{
        company: "Previous employer", jobTitle: "Developer", responsibilities: ["Built an API"],
        startDate: "2024", endDate: "2025-01-15", current: true,
      }],
      projects: [...otherProjects, {
        title: "Inventory tracker", description: "Built a backend API for tracking equipment and verified it with 700 tests.", technologies: ["Python"],
        startDate: "2025-06-01", endDate: "2025-08",
        githubUrl: "https://example.com/private-repo",
      }],
    } };
  } } } };
  context.after(() => { delete globalThis.chrome; });

  const calls = [];
  const endpoint = "https://drafts.example.com/api/application-drafts";
  const provider = createDraftProvider(endpoint, new AbortController().signal, async (url, request) => {
    assert.equal(url.href, endpoint);
    assert.deepEqual(request.headers, { "Content-Type": "application/json" });
    assert.equal(request.redirect, "error");
    calls.push(JSON.parse(request.body));
    return Response.json({ answer: "I like the focus on hospital operations. [[APPLICANT_EXAMPLE]]. I'd like to bring that experience to this role." });
  });

  const draft = await draftApplicationAnswer(provider, draftInput);
  assert.equal(profileReads, 1);
  assert.deepEqual(calls, [{
    ...draftInput,
    includeApplicantExample: true,
    applicantContext: {
      achievements: [{
        text: "Built a backend API for tracking equipment and verified it with 700 tests.",
        source: { kind: "project", title: "Inventory tracker" },
      }],
      experiences: [{
        company: "Previous employer", jobTitle: "Developer", responsibilities: ["Built an API"],
        startDate: "2024", current: true,
      }],
      projects: [{
        title: "Inventory tracker", description: "Built a backend API for tracking equipment and verified it with 700 tests.",
        technologies: ["Python"],
        startDate: "2025-06-01", endDate: "2025-08",
      }, ...otherProjects.slice(0, 2)],
      skills: ["Python"],
      socialLinks: { linkedin: "https://www.linkedin.com/in/example", github: "https://github.com/example" },
    },
  }]);
  assert.equal(draft, "I like the focus on hospital operations. In my Inventory tracker project, I built a backend API for tracking equipment and verified it with 700 tests. I'd like to bring that experience to this role.");
});

test("keeps the local work example even when the model omits the placeholder", async context => {
  globalThis.chrome = { storage: { local: { get: async () => ({ userProfile: {
    experience: [{ jobTitle: "Backend Intern", responsibilities: ["Wrote tests for the scheduling API"] }],
  } }) } } };
  context.after(() => { delete globalThis.chrome; });
  const provider = { async callDraftTool() { return { answer: "I'd like to work on hospital software." }; } };

  const draft = await draftApplicationAnswer(provider, draftInput);
  assert.equal(draft, "I'd like to work on hospital software.\n\nIn my Backend Intern role, I wrote tests for the scheduling API.");
});

test("uses the model's personalized answer without appending a second profile example", async context => {
  globalThis.chrome = { storage: { local: { get: async () => ({ userProfile: {
    firstName: "Sam", email: "applicant@example.test", skills: ["Python", "FastAPI"],
    experience: [{
      company: "Example Studio", jobTitle: "Backend Intern",
      responsibilities: ["Reduced backend latency by 35%.", "Joined the team in 2024."],
    }],
    projects: [{
      title: "Inventory tracker", description: "Built a backend API and wrote 700 tests.", technologies: ["Python"],
      githubUrl: "https://example.test/private-repo",
    }],
  } }) } } };
  context.after(() => { delete globalThis.chrome; });

  const answer = "I'd like to apply my backend testing experience to hospital software.";
  const provider = {
    async callDraftTool(input) {
      assert.deepEqual(input, {
        ...draftInput,
        includeApplicantExample: true,
        applicantContext: {
          achievements: [
            { text: "Reduced backend latency by 35%.", source: { kind: "experience", title: "Backend Intern" } },
            { text: "Built a backend API and wrote 700 tests.", source: { kind: "project", title: "Inventory tracker" } },
          ],
          experiences: [{
            company: "Example Studio", jobTitle: "Backend Intern",
            responsibilities: ["Reduced backend latency by 35%.", "Joined the team in 2024."],
          }],
          projects: [{ title: "Inventory tracker", description: "Built a backend API and wrote 700 tests.", technologies: ["Python"] }],
          skills: ["Python", "FastAPI"],
        },
      });
      return { answer, usedApplicantContext: true };
    },
  };

  assert.equal(await draftApplicationAnswer(provider, draftInput), answer);
});
