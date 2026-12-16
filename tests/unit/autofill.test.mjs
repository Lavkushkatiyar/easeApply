import assert from "node:assert/strict";
import test from "node:test";
import { autofillFields } from "../../src/content/autofill.ts";
import { formFixtures } from "../support/form-fixtures.mjs";

test("fills an empty editable input and emits events without replacing existing text", async context => {
  const { field, section } = formFixtures(context);
  const group = section("Personal");
  const empty = field("First name", group).element;
  const filled = field("Last name", group, { value: "Existing" }).element;
  const disabled = field("Email", group, { disabled: true }).element;
  const filledElements = [];
  assert.equal(await autofillFields([
    { element: empty, value: "Sam" },
    { element: filled, value: "Patel" },
    { element: disabled, value: "sam@example.test" },
  ], element => filledElements.push(element)), 1);
  assert.deepEqual(filledElements, [empty]);
  assert.equal(empty.value, "Sam");
  assert.deepEqual(empty.events, ["input", "change"]);
  assert.equal(filled.value, "Existing");
  assert.equal(disabled.value, "");
});
