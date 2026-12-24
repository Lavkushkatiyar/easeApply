import assert from "node:assert/strict";
import test from "node:test";
import { startFactCapture, stopFactCapture } from "../../src/content/fact-capture.ts";
import { formFixtures } from "../support/form-fixtures.mjs";

test("does not capture repeatable record values as global facts", context => {
  const { field, section } = formFixtures(context);
  const listeners = new Map();
  globalThis.document = {
    addEventListener: (type, listener) => listeners.set(type, listener),
  };
  globalThis.window = {
    setTimeout: callback => {
      callback();
      return 1;
    },
    clearTimeout: () => {},
  };
  globalThis.InputEvent = class {};
  context.after(() => {
    stopFactCapture();
    delete globalThis.document;
    delete globalThis.window;
    delete globalThis.InputEvent;
  });

  const experienceLocation = field("Location", section("Experience 1"));
  experienceLocation.element.value = "Bengaluru";
  const personalLocation = field("Location", section("Personal information"));
  personalLocation.element.value = "Bengaluru";
  let activeField = experienceLocation;
  const suggestions = [];
  startFactCapture(() => [activeField], suggestion => suggestions.push(suggestion));

  listeners.get("input")({ isTrusted: true, target: experienceLocation.element });
  assert.deepEqual(suggestions, []);

  activeField = personalLocation;
  listeners.get("input")({ isTrusted: true, target: personalLocation.element });
  assert.deepEqual(suggestions, [{ question: "Location", answer: "Bengaluru" }]);
});
