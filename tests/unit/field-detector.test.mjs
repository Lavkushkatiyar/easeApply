import assert from "node:assert/strict";
import test from "node:test";
import { detectFormFields } from "../../src/content/field-detector.ts";
import { formFixtures } from "../support/form-fixtures.mjs";

test("scans the supplied root and collects accessible labels, options, and required state", context => {
  const { Input, Select } = formFixtures(context);
  const input = Object.assign(new Input(), {
    id: "email", name: "applicantEmail", type: "email",
    labels: [{ textContent: "Backup label" }],
    getAttribute: name => ({ "aria-labelledby": "contact email-label", "aria-required": "true" })[name],
    ownerDocument: { getElementById: id => ({ textContent: id === "contact" ? "Contact" : "Email" }) },
    closest: () => null,
  });
  const select = Object.assign(new Select(), {
    type: "select-multiple",
    options: [{ text: "JavaScript", value: "js" }],
  });
  const [email, skills] = detectFormFields({ querySelectorAll: () => [input, select] });
  assert.equal(email.element, input);
  assert.equal(email.label, "Contact Email");
  assert.equal(email.type, "email");
  assert.equal(email.required, true);
  assert.deepEqual(skills.options, [{ text: "JavaScript", value: "js" }]);
});

test("recovers a textarea question from a wrapping label with a mismatched for attribute", context => {
  formFixtures(context);
  const question = "What interests you about working for this company?";
  const textarea = Object.assign(new HTMLTextAreaElement(), {
    tagName: "TEXTAREA",
    id: "form-input--customQuestionAnswers[24103][answer]",
    labels: [],
    getAttribute: () => null,
    ownerDocument: { getElementById: () => null },
    textContent: "Default answer text",
  });
  const wrappingLabel = {
    htmlFor: "form-input--undefined",
    querySelectorAll: () => [textarea],
    cloneNode() {
      const clone = {
        textContent: `\n  ${question}\n  ${textarea.textContent}`,
        querySelector: () => ({
          remove: () => { clone.textContent = `\n  ${question}\n`; },
        }),
      };
      return clone;
    },
  };
  textarea.closest = selector => selector === "label" ? wrappingLabel : null;

  const [field] = detectFormFields({ querySelectorAll: () => [textarea] });

  assert.equal(field.label, question);
  assert.equal(textarea.textContent, "Default answer text");
});
