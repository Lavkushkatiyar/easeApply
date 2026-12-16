import assert from "node:assert/strict";
import test from "node:test";
import { mapFields } from "../../src/content/field-mapper.ts";
import { createEducationEntry, createEmptyProfile } from "../../src/profile/profile.types.ts";
import { formFixtures } from "../support/form-fixtures.mjs";

test("maps profile fields, passing a deduplicated skill list to combobox controls", context => {
  const { field, section } = formFixtures(context);
  const profile = createEmptyProfile();
  profile.firstName = "Sam";
  profile.lastName = "Patel";
  profile.skills = new Set(["JS", "JavaScript", "React"]);
  const personal = section("Personal information");
  const skills = { ...field("Skills", personal), isCombobox: true };
  const matches = mapFields([field("Full name", personal), skills], profile);
  assert.deepEqual(matches.map(match => match.value), ["Sam Patel", { skills: ["JavaScript", "React"] }]);
});

test("does not fall back to the first saved entry in an extra section or fill references", context => {
  const { field, section } = formFixtures(context);
  const profile = createEmptyProfile();
  profile.firstName = "Sam";
  profile.education = [{ ...createEducationEntry(), institution: "College A" }];
  const matches = mapFields([
    field("Institution", section("Education 1")),
    field("Institution", section("Education 2")),
    field("First name", section("References")),
  ], profile);
  assert.deepEqual(matches.map(match => match.value), ["College A"]);
});
