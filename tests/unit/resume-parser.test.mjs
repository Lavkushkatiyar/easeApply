import assert from "node:assert/strict";
import test from "node:test";

import { parseResumeText } from "../../src/parser/resume-parser.ts";

const resumeText = `
Aarav Sharma
aarav@example.com
+91 9876543210
https://github.com/aaravsharma
https://linkedin.com/in/aaravsharma

EDUCATION
University of Mysore
BCA, Computer Applications
2025 - Present

EXPERIENCE
Software Engineer Intern — Acme Technologies
July 2025 - March 2026
- Developed REST APIs using Python and FastAPI.
- Worked with PostgreSQL.

SKILLS
Python, FastAPI, PostgreSQL, Docker, Git
`;

test("extracts personal information", () => {
    const result = parseResumeText(resumeText);

    assert.equal(result.name, "Aarav Sharma");
    assert.equal(result.email, "aarav@example.com");
    assert.equal(result.phone, "+91 9876543210");
});

test("extracts social links", () => {
    const result = parseResumeText(resumeText);

    assert.equal(result.github, "https://github.com/aaravsharma");
    assert.equal(result.linkedin, "https://linkedin.com/in/aaravsharma");
});

test("extracts technical skills", () => {
    const result = parseResumeText(resumeText);

    const expectedSkills = [
        "Python",
        "FastAPI",
        "PostgreSQL",
        "Docker",
        "Git",
        'REST APIs',
    ];
    assert.deepEqual(
        new Set(result.skills),
        new Set(expectedSkills),
    );
});

test("extracts education and experience", () => {
    const result = parseResumeText(resumeText);

    assert.equal(result.education[0]?.degree, "BCA");
    assert.equal(result.education[0]?.institution, "University of Mysore");

    assert.equal(result.experience[0]?.role, "Software Engineer Intern");
    assert.equal(result.experience[0]?.company, "Acme Technologies");
});

// test("associates multiline company and role headings", () => {
//     const result = parseResumeText(`
// EXPERIENCE
// Acme Technologies
// Software Engineer Intern July 2025 – March 2026
// • Developed REST APIs.
// Example Learning
// Education Consultant March 2026 – October 2026
// • Demonstrated technical products.
// `);

//     assert.deepEqual(
//         result.experience.map(entry => entry.company),
//         ["Acme Technologies", "Example Learning"],
//     );

//     assert.deepEqual(
//         result.experience[0].description,
//         ["Developed REST APIs."],
//     );
// });