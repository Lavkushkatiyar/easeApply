import assert from "node:assert/strict";
import test from "node:test";
import {
  detectRepeatableSections, getRepeatableContainers,
} from "../../src/content/repeatable-detector.ts";
import { formFixtures } from "../support/form-fixtures.mjs";

function button(label, form, disabled = false) {
  return {
    textContent: label,
    closest: selector => selector === "form" ? form : null,
    isConnected: true,
    getAttribute: () => null,
    matches: () => disabled,
    getClientRects: () => [{}],
  };
}

test("recognizes available Add buttons, skipping ambiguous controls within the same form", () => {
  const first = {};
  const second = {};
  const addProject = button("Add project", second);
  const root = {
    querySelectorAll: () => [
      button("Add education", first),
      button("Add qualification", first),
      button("Add experience", first, true),
      button("Remove education", first),
      addProject,
    ],
  };

  assert.deepEqual(detectRepeatableSections(root), [
    { type: "projects", root: second, addButton: addProject },
  ]);
});

test("counts containers once and excludes fields belonging to another section type", context => {
  const { field, section, form } = formFixtures(context);
  const education = section("Education 1");
  form.querySelectorAll = () => [
    field("School", education).element,
    field("Degree", education).element,
    field("Company", section("Experience 1")).element,
  ];
  assert.deepEqual(getRepeatableContainers({ type: "education", root: form }), [education]);
});
