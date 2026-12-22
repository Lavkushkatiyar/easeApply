import assert from "node:assert/strict";
import test from "node:test";
import { handleDraftFill } from "../../src/content/application-actions.ts";
import { detectApplicationFields, summarizeFields } from "../../src/content/field-review.ts";
import { autofillApplicationDrafts, autofillDraftQuestions } from "../../src/popup/application-draft.ts";
import { formFixtures } from "../support/form-fixtures.mjs";

const question = "What interests you about working for this company?";
const application = { title: "Backend Intern", company: "EaseOps" };
const answer = "I built a backend API and wrote over 700 tests for it.\n\nYou can check out some of my work here:\nPortfolio: https://example.com/portfolio\nGitHub: https://github.com/example";
const message = { type: "FILL_DRAFT", draft: { question, application, answer } };

function setupApplication(context, { hostname = "wellfound.com", job = application } = {}) {
  formFixtures(context);
  const fields = [];
  const page = {
    location: { hostname },
    getElementById: () => null,
    querySelectorAll(selector) {
      if (selector === 'script[type="application/ld+json"]') {
        return [{ textContent: JSON.stringify({
          "@type": "JobPosting", title: job.title, hiringOrganization: { name: job.company },
        }) }];
      }
      return selector.startsWith("input, textarea, select") ? fields : [];
    },
  };
  globalThis.document = page;
  globalThis.chrome = { storage: { local: { get: async () => ({}) } } };
  context.after(() => { delete globalThis.document; delete globalThis.chrome; });

  Object.defineProperty(HTMLTextAreaElement.prototype, "value", {
    get() { return this.currentValue; },
    set(value) { this.currentValue = value; },
  });

  return (label = question, initialValue = "", maxLength = -1) => {
    const field = Object.assign(new HTMLTextAreaElement(), {
      tagName: "TEXTAREA", id: "", maxLength, isConnected: true, ownerDocument: page,
      labels: [{ textContent: label }], currentValue: initialValue, trackedValue: initialValue,
      acceptedValue: initialValue, events: [],
      getAttribute: () => null, closest: () => null, matches: () => false, getClientRects: () => [{}],
      dispatchEvent(event) {
        this.events.push(event.type);
        if (event.type === "input" && this.trackedValue !== this.value) {
          this.acceptedValue = this.value;
          this.trackedValue = this.value;
        }
      },
    });
    Object.defineProperty(field, "value", {
      get() { return this.currentValue; },
      set(value) { this.currentValue = value; this.trackedValue = value; },
    });
    fields.push(field);
    return field;
  };
}

test("preserves paragraph and link breaks in the matching Wellfound textarea", async context => {
  const addTextarea = setupApplication(context, { hostname: "www.wellfound.com" });
  const target = addTextarea();
  const other = addTextarea("Why are you interested in this role?");

  const review = await handleDraftFill({ ...message, draft: { ...message.draft, answer: answer.replaceAll("\n", "\r\n") } });

  assert.equal(review.filledCount, 1);
  assert.equal(review.fields[0].filled, true);
  assert.equal(target.acceptedValue, answer);
  assert.equal(target.value, answer);
  assert.deepEqual(target.events, ["input", "change"]);
  assert.equal(other.value, "");
});

test("autofills an unmatched Wellfound question from the drafting provider", async context => {
  const addTextarea = setupApplication(context);
  const target = addTextarea();
  const filled = addTextarea("Why do you want to work in this role?", "My answer");
  const ambiguous = addTextarea("What makes you a fit for this position?");
  addTextarea("What makes you a fit for this position?");
  const review = { ...summarizeFields(detectApplicationFields(), []), application };
  const questions = autofillDraftQuestions(review);
  assert.deepEqual(questions, [question]);

  const provider = {
    async callDraftTool(input) {
      assert.deepEqual(input, { application, question });
      return { answer };
    },
  };
  const result = await autofillApplicationDrafts(provider, application, questions, new AbortController().signal,
    async draft => handleDraftFill({ type: "FILL_DRAFT", draft }),
  );

  assert.equal(result.review.fields[0].filled, true);
  assert.equal(target.value, answer);
  assert.equal(filled.value, "My answer");
  assert.equal(ambiguous.value, "");
});

test("cancels an in-flight draft before it can fill a field", async () => {
  const controller = new AbortController();
  const provider = {
    async callDraftTool() {
      controller.abort();
      return { answer };
    },
  };
  const result = await autofillApplicationDrafts(provider, application, [question], controller.signal,
    async () => assert.fail("A canceled draft must never fill the application"),
  );
  assert.equal(result.review, undefined);
  assert.deepEqual(result.notices, []);
});

test("preserves existing answers and refuses drafts beyond the textarea limit", async context => {
  const addTextarea = setupApplication(context);
  const target = addTextarea(question, "My existing answer", 10);

  assert.match((await handleDraftFill(message)).error, /already has an answer/);
  assert.equal(target.value, "My existing answer");
  target.value = "";
  assert.match((await handleDraftFill(message)).error, /10 characters or fewer/);
  assert.equal(target.value, "");
});

test("refuses an ambiguous question, a different job, and a non-Wellfound page", async context => {
  const addTextarea = setupApplication(context, { job: { ...application, company: "Another Company" } });
  const first = addTextarea();

  assert.match((await handleDraftFill(message)).error, /application changed/);
  const second = addTextarea();
  assert.match((await handleDraftFill(message)).error, /unique Wellfound question/);
  document.location.hostname = "wellfound.com.example.org";
  assert.match((await handleDraftFill(message)).error, /available on Wellfound/);
  assert.equal(first.value, "");
  assert.equal(second.value, "");
});
