import assert from "node:assert/strict";
import test from "node:test";
import {
  createEducationEntry, createEmptyProfile, createExperienceEntry,
} from "../../src/profile/profile.types.ts";
import { deleteProfile, getProfile, saveProfile } from "../../src/storage/profile-storage.ts";

function mockStorage(context, saved) {
  const properties = {
    userProfile: saved,
  };
  globalThis.chrome = {
    storage: {
      local: {
        get: async key => ({ [key]: properties[key] }),
        set: async values => Object.assign(properties, structuredClone(values)),
        remove: async key => { delete properties[key]; },
      },
    },
  };
  context.after(() => { delete globalThis.chrome; });
  return properties;
}

test("loads legacy single-entry profiles and supplies missing defaults", async context => {
  mockStorage(context, {
    firstName: "Sam",
    education: { institution: "College", courseDuration: "48" },
    experience: { company: "Studio", responsibilities: ["Design"] },
    skills: ["JS", "JS"],
  });

  const profile = await getProfile();
  assert.equal(profile.firstName, "Sam");
  assert.deepEqual(profile.education, [{
    ...createEducationEntry(),
    institution: "College",
    courseDurationYears: "4",
  }]);
  assert.deepEqual(profile.experience, [{
    ...createExperienceEntry(), company: "Studio", responsibilities: ["Design"],
  }]);
  assert.deepEqual(profile.skills, new Set(["JS"]));
  assert.deepEqual(profile.projects, []);
  assert.deepEqual(profile.certifications, []);
  assert.equal(profile.links.leetcode, "");
});

test("persists newest-first history and serializes skills without mutating the input", async context => {
  const stored = mockStorage(context);
  const profile = createEmptyProfile();
  profile.skills.add("React");
  profile.education = [
    { ...createEducationEntry(), institution: "Earlier", startDate: "2020-01-01" },
    { ...createEducationEntry(), institution: "Later", startDate: "2025-01-01" },
  ];
  profile.experience = [
    { ...createExperienceEntry(), company: "Earlier", startDate: "2021-01-01" },
    { ...createExperienceEntry(), company: "Later", startDate: "2024-01-01" },
  ];

  await saveProfile(profile);
  assert.deepEqual(stored.userProfile.skills, ["React"]);
  assert.equal(profile.education[0].institution, "Earlier");
  assert.equal(profile.experience[0].company, "Earlier");
  const reloaded = await getProfile();
  assert.deepEqual(reloaded.education.map(entry => entry.institution), ["Later", "Earlier"]);
  assert.deepEqual(reloaded.experience.map(entry => entry.company), ["Later", "Earlier"]);
  assert.deepEqual(reloaded.skills, new Set(["React"]));

  await deleteProfile();
  assert.equal(await getProfile(), null);
});
