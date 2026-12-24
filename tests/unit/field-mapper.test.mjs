import assert from "node:assert/strict";
import test from "node:test";
import { createFieldMapping, mapFields } from "../../src/content/field-mapper.ts";
import { createEducationEntry, createEmptyProfile, createExperienceEntry } from "../../src/profile/profile.types.ts";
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

test("does not expose an experience location through the global profile mapping", context => {
  const { field, section } = formFixtures(context);
  const profile = createEmptyProfile();
  profile.experience = [
    { ...createExperienceEntry(), location: "Bengaluru" },
  ];
  assert.equal(createFieldMapping(profile).employmentLocation, undefined);

  const fields = [
    field("Employment location", section("Work authorization")),
    field("Location", section("Experience 1")),
  ];
  assert.deepEqual(mapFields(fields, profile).map(match => match.value), ["Bengaluru"]);
});

test("maps split and combined dates without inventing a month for a year-only record", context => {
  const { field, section } = formFixtures(context);
  const profile = createEmptyProfile();
  profile.education = [{ ...createEducationEntry(), startDate: "2022", endDate: "2025-11-03" }];
  const group = section("Education");
  const matches = mapFields([
    field("Start month", group), field("Start year", group),
    { ...field("Start date", group), type: "month" },
    { ...field("End date", group), placeholder: "MM/YYYY" },
    { ...field("End date", group), type: "month" },
  ], profile);
  assert.deepEqual(matches.map(match => match.value), ["2022", "11/2025", "2025-11"]);
});
