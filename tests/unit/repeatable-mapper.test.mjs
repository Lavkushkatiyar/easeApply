import assert from "node:assert/strict";
import test from "node:test";
import {
  createRepeatableMappings, getFieldKey, mapRepeatableFields,
} from "../../src/content/repeatable-mapper.ts";
import {
  createEducationEntry, createEmptyProfile, createExperienceEntry,
} from "../../src/profile/profile.types.ts";
import { formFixtures } from "../support/form-fixtures.mjs";

test("builds mappings from nonblank entries and leaves a current role's end date unset", () => {
  const profile = createEmptyProfile();
  profile.education = [createEducationEntry(), {
    ...createEducationEntry(),
    institution: "College",
    degreeName: "B.Tech.",
    cgpa: "8.5",
    courseDurationYears: "4",
  }];
  profile.experience = [{
    ...createExperienceEntry(), company: "Studio", current: true,
    endDate: "2025-01-01", responsibilities: ["Build", "Review"],
  }];
  profile.projects = [{
    title: "Portfolio", description: "", technologies: ["React", "CSS"],
    githubUrl: "", liveUrl: "", startDate: "", endDate: "",
  }];
  profile.certifications = [{
    name: "Cloud", issuer: "Provider", issueDate: "", expiryDate: "",
    credentialId: "CERT-1", credentialUrl: "",
  }];
  const mappings = createRepeatableMappings(profile);
  assert.equal(mappings.education.length, 1);
  assert.equal(mappings.education[0].university, "College");
  assert.equal(mappings.education[0].degreeName, "B.Tech.");
  assert.equal(mappings.education[0].cgpa, "8.5");
  assert.equal(mappings.education[0].courseDuration, "4");
  assert.equal(mappings.experience[0].employmentEnd, undefined);
  assert.equal(mappings.experience[0].responsibilities, "Build\nReview");
  assert.equal(mappings.projects[0].projectTechnologies, "React, CSS");
  assert.equal(mappings.certifications[0].certificationCredentialId, "CERT-1");
});

test("uses section-specific meanings before exact aliases or the fallback recognizer", () => {
  assert.equal(getFieldKey("Start date", "education"), "educationStart");
  assert.equal(getFieldKey("Start date", "experience"), "employmentStart");
  assert.equal(getFieldKey("GitHub", "projects"), "projectGithub");
  assert.equal(getFieldKey("GitHub"), "github");
  assert.equal(getFieldKey("Name of degree", "education"), "degreeName");
  assert.equal(getFieldKey("Course duration (years, optional)", "education"), "courseDuration");
  assert.equal(getFieldKey("Start date"), undefined);
  assert.equal(getFieldKey("Where did you study?", "education", () => "university"), "university");
});

test("assigns consecutive entries to distinct sections and reserves unmatched extra sections", context => {
  const { field, section } = formFixtures(context);
  const first = section("Education 1");
  const fields = [
    field("School", first), field("Degree", first),
    field("Name", section("Education 2")),
    field("School", section("Education 3")),
  ];
  const mappings = {
    education: [{ university: "College A", degree: "BS" }, { university: "College B", degree: "MS" }],
    experience: [], projects: [], certifications: [],
  };
  const results = mapRepeatableFields(fields, mappings, item => item.label, () => undefined);
  assert.deepEqual([...results.values()], ["College A", "BS", "College B", undefined]);
  assert.equal(results.has(fields[3]), true);
});
