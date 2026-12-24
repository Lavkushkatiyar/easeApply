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

test("maps each experience field from its own record, including location", context => {
  const { field, section } = formFixtures(context);
  const profile = createEmptyProfile();
  profile.city = "Global city";
  profile.experience = [
    {
      ...createExperienceEntry(), company: "Company A", jobTitle: "Engineer A",
      location: "Bengaluru", startDate: "2021", responsibilities: ["Built A"],
    },
    {
      ...createExperienceEntry(), company: "Company B", jobTitle: "Engineer B",
      location: "Lucknow", startDate: "2022", responsibilities: ["Built B"],
    },
    {
      ...createExperienceEntry(), company: "Company C", jobTitle: "Engineer C",
      location: "Hyderabad", startDate: "2023", responsibilities: ["Built C"],
    },
  ];
  const records = profile.experience.map((_, index) => {
    const group = section(`Experience ${index + 1}`);
    return [
      field("Company", group),
      field("Job title", group),
      field("Location", group),
      field("Start date", group),
      field("Description", group),
    ];
  }).flat();

  const mapped = mapRepeatableFields(
    records,
    createRepeatableMappings(profile),
    item => item.label,
    () => undefined,
  );

  assert.deepEqual([...mapped.values()], profile.experience.flatMap(entry => [
    entry.company, entry.jobTitle, entry.location, entry.startDate, entry.responsibilities.join("\n"),
  ]));
});

test("does not substitute another experience or a profile city for a missing record value", context => {
  const { field, section } = formFixtures(context);
  const profile = createEmptyProfile();
  profile.city = "Bengaluru";
  profile.experience = [
    { ...createExperienceEntry(), company: "Company A", location: "" },
    { ...createExperienceEntry(), company: "Company B", location: "Lucknow" },
  ];
  const missingLocation = field("Location", section("Experience 1"));
  const presentLocation = field("Location", section("Experience 2"));

  const mapped = mapRepeatableFields(
    [missingLocation, presentLocation],
    createRepeatableMappings(profile),
    item => item.label,
    () => undefined,
  );

  assert.equal(mapped.get(missingLocation), "");
  assert.equal(mapped.get(presentLocation), "Lucknow");
});

test("maps each education field from its own record", context => {
  const { field, section } = formFixtures(context);
  const profile = createEmptyProfile();
  profile.education = [
    { ...createEducationEntry(), institution: "College A", degree: "Bachelor", startDate: "2018", endDate: "2022" },
    { ...createEducationEntry(), institution: "College B", degree: "Master", startDate: "2022", endDate: "2024" },
  ];
  const records = profile.education.map((_, index) => {
    const group = section(`Education ${index + 1}`);
    return [
      field("Institution", group),
      field("Degree", group),
      field("Start date", group),
      field("End date", group),
    ];
  }).flat();

  const mapped = mapRepeatableFields(
    records,
    createRepeatableMappings(profile),
    item => item.label,
    () => undefined,
  );

  assert.deepEqual([...mapped.values()], profile.education.flatMap(entry => [
    entry.institution, entry.degree, entry.startDate, entry.endDate,
  ]));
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
