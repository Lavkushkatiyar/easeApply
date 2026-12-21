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

async function startDraftEndpoint(testContext, { fetchRequest, accessToken }) {
  const requestDraft = createOpenRouterProvider("test-openrouter-key", fetchRequest);
  const server = createApp({ requestDraft, accessToken }).listen(0, "127.0.0.1");
  testContext.after(() => new Promise(resolve => server.close(resolve)));
  await once(server, "listening");
  return `http://127.0.0.1:${server.address().port}/api/application-drafts`;
}

function postDraft(endpoint, body, headers) {
  return fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}

test("produces a validated draft using the configured NVIDIA model", async testContext => {
  const answer = "I am drawn to building software that helps hospitals run smoothly.";
  const endpoint = await startDraftEndpoint(testContext, {
    accessToken: "pilot-token",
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

  const response = await postDraft(endpoint, publicJob, { Authorization: "Bearer pilot-token" });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("Cache-Control"), "no-store");
  assert.deepEqual(await response.json(), { answer });
});

test("rejects missing authorization and profile data before calling OpenRouter", async testContext => {
  let providerCalls = 0;
  const endpoint = await startDraftEndpoint(testContext, {
    accessToken: "pilot-token",
    fetchRequest: async () => { providerCalls++; },
  });

  const unauthorized = await postDraft(endpoint, publicJob, { Authorization: "Bearer other-token" });
  assert.equal(unauthorized.status, 401);
  const withProfile = await postDraft(endpoint, { ...publicJob, applicant: { skills: ["Python"] } }, {
    Authorization: "Bearer pilot-token",
  });
  assert.equal(withProfile.status, 400);
  assert.equal(providerCalls, 0);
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
