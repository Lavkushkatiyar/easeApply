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
