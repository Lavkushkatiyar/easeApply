import assert from "node:assert/strict";
import { once } from "node:events";
import test from "node:test";
import { createApp } from "../src/app.js";
import { createOpenRouterProvider } from "../src/openrouter.js";

const publicJob = {
  application: { title: "Backend Intern", company: "Example Company" },
  question: "What interests you about working for this company?",
  companySummary: "It builds hospital operations software.",
};
const applicantContext = {
  achievements: [{ text: "Wrote 700 tests.", source: { kind: "project", title: "Inventory tracker" } }],
  experiences: [{ jobTitle: "Backend Intern", responsibilities: ["Built an API."], startDate: "2024", current: true }],
  projects: [{
    title: "Inventory tracker", description: "Wrote 700 tests.", technologies: ["Python"],
    startDate: "2025-06-01", endDate: "2025-08",
  }],
  skills: ["Python"],
  socialLinks: { linkedin: "https://www.linkedin.com/in/example", github: "https://github.com/example" },
};

async function startDraftEndpoint(testContext, {
  fetchRequest, model = "nvidia/nemotron-3.5-super-vl:free",
  requestDraft = createOpenRouterProvider("test-openrouter-key", model, fetchRequest),
}) {
  const server = createApp({ requestDraft }).listen(0, "127.0.0.1");
  testContext.after(() => new Promise(resolve => server.close(resolve)));
  await once(server, "listening");
  return `http://127.0.0.1:${server.address().port}/api/application-drafts`;
}

function postDraft(endpoint, body) {
  return fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

test("produces a validated draft using the configured NVIDIA model", async testContext => {
  const answer = "I am drawn to building software that helps hospitals run smoothly.";
  const endpoint = await startDraftEndpoint(testContext, {
    fetchRequest: async (url, request) => {
      assert.equal(url, "https://openrouter.ai/api/v1/chat/completions");
      assert.equal(request.headers.Authorization, "Bearer test-openrouter-key");
      const body = JSON.parse(request.body);
      assert.equal(body.model, "nvidia/nemotron-3.5-super-vl:free");
      assert.equal(body.provider.require_parameters, true);
      assert.equal(body.response_format.type, "json_schema");
      assert.equal(body.response_format.json_schema.strict, true);
      assert.deepEqual(body.response_format.json_schema.schema.required, ["answer"]);
      assert.deepEqual(JSON.parse(body.messages[1].content), publicJob);
      return Response.json({ choices: [{
        finish_reason: "stop",
        message: { content: JSON.stringify({ answer: `  ${answer}\n` }) },
      }] });
    },
  });

  const response = await postDraft(endpoint, publicJob);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("Cache-Control"), "no-store");
  assert.deepEqual(await response.json(), { answer });
});

test("rejects invalid job fields before calling OpenRouter", async testContext => {
  let providerCalls = 0;
  const endpoint = await startDraftEndpoint(testContext, {
    fetchRequest: async () => { providerCalls++; },
  });

  const invalid = await postDraft(endpoint, { ...publicJob, application: { ...publicJob.application, title: "" } });
  assert.equal(invalid.status, 400);
  assert.deepEqual(await invalid.json(), {
    code: "INVALID_DRAFT_REQUEST",
    error: "Check the job details and question.",
    fields: ["application.title"],
  });
  assert.equal(providerCalls, 0);
});

test("sends saved social URLs unchanged to free models without other profile fields", async testContext => {
  const input = { ...publicJob, roleSummary: "Build APIs for hospital teams." };
  const socialLinks = {
    github: "https://github.com/Example/",
    portfolio: "https://example.org/work%20samples?source=profile#projects",
  };
  const opening = "The chance to build APIs for hospital teams caught my attention.";
  const portfolio = `Portfolio: ${socialLinks.portfolio}`;
  const github = `GitHub: ${socialLinks.github}`;
  const endpoint = await startDraftEndpoint(testContext, {
    fetchRequest: async (_url, request) => {
      const body = JSON.parse(request.body);
      assert.equal(body.model, "nvidia/nemotron-3.5-super-vl:free");
      assert.deepEqual(body.provider, { require_parameters: true });
      assert.deepEqual(body.reasoning, { enabled: false });
      assert.deepEqual(JSON.parse(body.messages[1].content), { ...input, socialLinks });
      return Response.json({ choices: [{
        finish_reason: "stop",
        message: { content: JSON.stringify({ answer: `${opening} ${portfolio} ${github}` }) },
      }] });
    },
  });

  const response = await postDraft(endpoint, {
    ...input, applicantContext: { ...applicantContext, socialLinks },
    applicant: { email: "example@example.com", skills: ["Python"] },
  });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { answer: `${opening}\n\n${portfolio}\n${github}` });
});

test("drops example social links and their introduction when the model received no profile", async testContext => {
  const answer = "I'd love to learn how you handle voice interactions at scale.";
  const inventedFooter = String.raw`You can check out some of my work here: Portfolio: https\://example.com/portfolio GitHub: https\://github.com/example`;
  const endpoint = await startDraftEndpoint(testContext, {
    fetchRequest: async () => Response.json({ choices: [{
      finish_reason: "stop",
      message: { content: JSON.stringify({ answer: `${answer} ${inventedFooter}` }) },
    }] }),
  });

  const response = await postDraft(endpoint, publicJob);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { answer });
});

test("sends profile evidence to an eligible model and reports that the model received it", async testContext => {
  const opening = "I wrote 700 tests on an inventory tracker, so I was drawn to your work on reliable hospital software.";
  const close = "I'd be happy to share what I learned.";
  const intro = "You can check out some of my work here:";
  const github = "GitHub: https://github.com/example";
  const linkedin = "LinkedIn: https://www.linkedin.com/in/example";
  const answer = `${opening}\n\n${close}\n\n${intro}\n${github}\n${linkedin}`;
  const rawAnswers = [
    answer.replaceAll("\n", "\r\n"),
    `${opening} ${intro} Portfolio: https://example.com/portfolio ${github.replace("https:", String.raw`https\:`)} ${linkedin} ${close}`,
  ];
  const endpoint = await startDraftEndpoint(testContext, {
    model: "openai/gpt-4o-mini",
    fetchRequest: async (_url, request) => {
      const body = JSON.parse(request.body);
      assert.deepEqual(JSON.parse(body.messages[1].content), { ...publicJob, applicantContext });
      assert.deepEqual(body.provider, { require_parameters: true, zdr: true, data_collection: "deny" });
      return Response.json({ choices: [{
        finish_reason: "stop",
        message: { content: JSON.stringify({ answer: rawAnswers.shift() }) },
      }] });
    },
  });

  for (let index = 0; index < 2; index++) {
    const response = await postDraft(endpoint, { ...publicJob, applicantContext });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { answer, usedApplicantContext: true });
  }
});

test("validates and preserves the applicant context for a private provider adapter", async testContext => {
  const answer = "I would bring my backend testing experience to your application.";
  const endpoint = await startDraftEndpoint(testContext, {
    async requestDraft(input) {
      assert.deepEqual(input, { ...publicJob, applicantContext });
      return { answer };
    },
  });

  const response = await postDraft(endpoint, {
    ...publicJob, applicantContext: { ...applicantContext, email: "applicant@example.test" },
  });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { answer });
});

test("handles invalid provider output and free-tier rate limits", async testContext => {
  const upstreamReplies = [
    Response.json({ choices: [{ finish_reason: "stop", message: { content: '{"answer":" "}' } }] }),
    new Response("rate-limited", { status: 429 }),
  ];
  const endpoint = await startDraftEndpoint(testContext, { fetchRequest: async () => upstreamReplies.shift() });

  const badDraft = await postDraft(endpoint, publicJob);
  assert.equal(badDraft.status, 502);
  const rateLimited = await postDraft(endpoint, publicJob);
  assert.equal(rateLimited.status, 429);
});
