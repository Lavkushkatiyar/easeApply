import assert from "node:assert/strict";
import test from "node:test";
import { fieldDefinitions, matchAlias } from "../src/content/field-aliases.ts";
import { recognize, selectField } from "../src/content/recognition.ts";

test("every registered alias resolves to its own key", () => {
  for (const [key, aliases] of Object.entries(fieldDefinitions)) {
    for (const alias of aliases) assert.equal(matchAlias(alias), key, alias);
  }
});

test("project title labels resolve to the project title field", () => {
  for (const label of ["Project title", "Project name", "Name of project"]) {
    assert.equal(matchAlias(label), "projectTitle");
  }
});

test("exact matches avoid model initialization", async () => {
  const labels = ["givenName", "Family_Name*", "LinkedIn URL", "Type of degree"];
  const result = await recognize(labels, () => assert.fail("Unexpected model call"));
  assert.deepEqual(Object.values(result), ["firstName", "lastName", "linkedin", "degree"]);
});

test("only distinct unresolved questions reach the model", async () => {
  const question = "How should we reach you by telephone?";
  const labels = ["Mobile Phone", question, question, "Reference email address", "What is your current salary?"];
  const result = await recognize(labels, async questions => {
    assert.deepEqual(questions, [question]);
    return { [question]: "phone" };
  });
  assert.deepEqual({ ...result }, { "Mobile Phone": "phone", [question]: "phone" });
});

test("low scores and close competitors are skipped", () => {
  const pick = (a, b) => selectField(new Map([["firstName", a], ["lastName", b]]));
  assert.equal(pick(0.39, 0.1), undefined);
  assert.equal(pick(0.67, 0.62), undefined);
  assert.equal(pick(0.4, 0.2), "firstName");
  assert.equal(pick(0.4, 0.65), "lastName");
});
