import assert from "node:assert/strict";
import test from "node:test";
import { mapSavedFacts } from "../../src/content/fact-mapper.ts";
import { mapAnswers } from "../../src/content/field-review.ts";
import { createEmptyProfile, createExperienceEntry } from "../../src/profile/profile.types.ts";
import { formFixtures } from "../support/form-fixtures.mjs";

test("does not apply a generic location fact to repeatable experience or education fields", async context => {
  const { field, section } = formFixtures(context);
  globalThis.chrome = {
    storage: {
      local: {
        get: async () => ({
          savedFacts: {
            location: { question: "Location", answer: "Bengaluru", updatedAt: "2026-01-01" },
          },
        }),
      },
    },
  };
  context.after(() => { delete globalThis.chrome; });

  const experience = field("Location", section("Experience 2"));
  const education = field("Location", section("Education 1"));
  const personal = field("Location", section("Personal information"));
  const mapped = await mapSavedFacts([experience, education, personal]);

  assert.deepEqual(mapped, [{ element: personal.element, value: "Bengaluru" }]);
});

test("continues resolving saved facts for non-repeatable fields", async context => {
  const { field, section } = formFixtures(context);
  globalThis.chrome = {
    storage: {
      local: {
        get: async () => ({
          savedFacts: {
            location: { question: "Location", answer: "Bengaluru", updatedAt: "2026-01-01" },
          },
        }),
      },
    },
  };
  context.after(() => { delete globalThis.chrome; });

  const personal = field("Location", section("Personal information"));

  assert.deepEqual(await mapSavedFacts([personal]), [
    { element: personal.element, value: "Bengaluru" },
  ]);
});

test("leaves a repeatable field empty when its profile record has no value", async context => {
  const { field, section } = formFixtures(context);
  globalThis.chrome = {
    storage: {
      local: {
        get: async () => ({
          savedFacts: {
            location: { question: "Location", answer: "Bengaluru", updatedAt: "2026-01-01" },
          },
        }),
      },
    },
  };
  context.after(() => { delete globalThis.chrome; });

  const profile = createEmptyProfile();
  profile.city = "Bengaluru";
  profile.experience = [{ ...createExperienceEntry(), company: "Company A" }];
  const location = field("Location", section("Experience 1"));

  assert.deepEqual(await mapAnswers([location], profile), []);
});
