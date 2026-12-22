import assert from "node:assert/strict";
import test from "node:test";
import { importResume } from "../../src/profile/importResume.ts";
import { createEmptyProfile, createProjectEntry } from "../../src/profile/profile.types.ts";
import { parseResumeText } from "../../src/parser/resume-parser.ts";

test("imports parsed contact details and skills without mutating the profile", () => {
  const original = createEmptyProfile();
  original.city = "Mysuru";
  original.links.portfolio = "https://example.com";
  const draft = importResume(original, parseResumeText(
    "Aarav Sharma\naarav@example.com\n+91 9876543210\nhttps://github.com/aarav\nSKILLS\nPython, Git",
  ));
  assert.equal(draft.firstName, "Aarav");
  assert.equal(draft.lastName, "Sharma");
  assert.equal(draft.email, "aarav@example.com");
  assert.equal(draft.phone, "+91 9876543210");
  assert.equal(draft.links.github, "https://github.com/aarav");
  assert.equal(draft.links.portfolio, original.links.portfolio);
  assert.equal(draft.city, original.city);
  assert.ok(draft.skills.has("Python"));
  assert.equal(original.firstName, "");
  assert.equal(original.skills.size, 0);
});

test("maps degree, responsibilities, partial dates and ongoing work into editable entries", () => {
  const draft = importResume(createEmptyProfile(), {
    ...parseResumeText(""),
    education: [{ institution: "Example University", degree: "BCA", field: "Computing", dates: "2020 - 2023" }],
    experience: [
      { company: "Acme", role: "Engineer", dates: "October 2024 – Present", description: ["Built APIs"] },
      { company: "Example", role: "Intern", dates: "Jul 2023 to March 2024", description: [] },
    ],
  });
  assert.equal(draft.education[0].degree, "Bachelor's degree");
  assert.equal(draft.education[0].degreeName, "BCA");
  assert.equal(draft.education[0].fieldOfStudy, "Computing");
  assert.equal(draft.education[0].startDate, "2020");
  assert.equal(draft.experience[0].startDate, "2024-10-01");
  assert.equal(draft.experience[0].current, true);
  assert.equal(draft.experience[0].endDate, "");
  assert.deepEqual(draft.experience[0].responsibilities, ["Built APIs"]);
  assert.equal(draft.experience[1].endDate, "2024-03-01");
  assert.deepEqual(importResume(draft, parseResumeText("")), draft);
});

test("imports résumé projects and preserves edits when the same résumé is imported again", () => {
  const profile = createEmptyProfile();
  profile.projects = [{ ...createProjectEntry(), title: "Inventory Tracker", description: "My revised description", startDate: "2024" }];
  const result = parseResumeText(`
SELECTED PROJECTS
Inventory Tracker | Python, FastAPI | Jan 2025 – Mar 2025 | GitHub
• Built a backend API for tracking hospital equipment and wrote 700+ tests.
Weather Dashboard
2024 – 2025
Tech Stack: React, Deno
• Created a dashboard that displays hourly forecasts.
EXPERIENCE
Acme Labs
Software Engineer Intern July 2025 – March 2026
• Worked on data processing.
`);

  assert.deepEqual(result.projects.map(({ title, description }) => [title, description]), [
    ["Inventory Tracker", "Built a backend API for tracking hospital equipment and wrote 700+ tests."],
    ["Weather Dashboard", "Created a dashboard that displays hourly forecasts."],
  ]);
  const imported = importResume(profile, result);
  assert.deepEqual(imported.projects, [
    {
      ...createProjectEntry(), title: "Inventory Tracker", description: "My revised description", technologies: ["Python", "FastAPI"],
      startDate: "2024", endDate: "2025-03-01",
    },
    {
      ...createProjectEntry(), title: "Weather Dashboard", description: "Created a dashboard that displays hourly forecasts.",
      technologies: ["React", "Deno"], startDate: "2024", endDate: "2025",
    },
  ]);
  assert.deepEqual(importResume(imported, result).projects, imported.projects);
  assert.deepEqual(importResume(imported, parseResumeText("SKILLS\nPython")).projects, imported.projects);
});
