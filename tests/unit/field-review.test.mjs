import assert from "node:assert/strict";
import test from "node:test";
import { summarizeFields } from "../../src/content/field-review.ts";
import { formFixtures } from "../support/form-fixtures.mjs";

test("offers a draft only for unanswered employer-specific textareas", context => {
  formFixtures(context);
  globalThis.document = { querySelectorAll: () => [] };
  context.after(() => { delete globalThis.document; });

  const textarea = (label, value = "") => ({
    label, type: "textarea", element: Object.assign(new HTMLTextAreaElement(), {
      id: "", value, getAttribute: () => null,
    }),
  });

  const question = "What interests you about working for this company?";
  const { fields } = summarizeFields([
    textarea(question),
    textarea(question, "I already answered."),
    textarea("What is your notice period?"),
    textarea("Enter your password for this company"),
  ], []);

  assert.deepEqual(fields, [
    { recognized: false, filled: false, draftQuestion: question },
    { recognized: false, filled: true },
    { recognized: false, filled: false },
    { recognized: false, filled: false },
  ]);

  document.location = { hostname: "wellfound.com" };
  const wellfoundReview = summarizeFields([textarea(question)], []);
  assert.deepEqual(wellfoundReview.fields, [
    { recognized: false, filled: false, draftQuestion: question, draftFillAvailable: true },
  ]);
});
