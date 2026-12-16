import assert from "node:assert/strict";
import test from "node:test";
import {
  canonicalSkill, skillKey, skillSearchTerms, suggestSkills, uniqueSkills,
} from "../../src/profile/skills.ts";

test("matches aliases while preserving meaningful punctuation and custom skills", () => {
  assert.equal(canonicalSkill("  js  "), "JavaScript");
  assert.equal(skillKey(" C Sharp "), skillKey("C#"));
  assert.notEqual(skillKey("C++"), skillKey("C#"));
  assert.equal(canonicalSkill("  Technical illustration  "), "Technical illustration");
});

test("deduplicates aliases and ignores blank saved skills", () => {
  assert.deepEqual(uniqueSkills(["JS", " ", "ReactJS", "JavaScript", "React"]), ["JavaScript", "React"]);
});

test("suggestions search aliases and exclude skills that are already selected", () => {
  assert.deepEqual(suggestSkills("k8s", new Set()), ["Kubernetes"]);
  assert.deepEqual(suggestSkills("k8s", new Set(["Kubernetes"])), []);
  assert.deepEqual(skillSearchTerms("JavaScript"), ["JavaScript", "JS"]);
  assert.deepEqual(skillSearchTerms("Technical illustration"), ["Technical illustration"]);
});
