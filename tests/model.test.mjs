import { readFile } from "node:fs/promises";
import test from "node:test";
import assert from "node:assert/strict";
import * as runtime from "@huggingface/transformers";
import { createPredictor } from "../src/popup/embeddings.ts";
import { recognize } from "../src/content/recognition.ts";
import { matchAlias } from "../src/content/field-aliases.ts";

// Same 30 supported labels as the original evaluation, including its two misses.
const cases = [
  ["First Name*", "firstName"],
  ["Last Name *", "lastName"],
  ["Email*", "email"],
  ["School", "university"],
  ["Degree", "degree"],
  ["LinkedIn Profile", "linkedin"],
  ["Website", "portfolio"],
  ["Full name\u2731", "fullName"],
  ["Phone \u2731", "phone"],
  ["LinkedIn URL", "linkedin"],
  ["GitHub URL", "github"],
  ["Current company", "currentCompany"],
  ["School or University", "university"],
  ["Field of Study", "fieldOfStudy"],
  ["Mobile Phone *", "phone"],
  ["givenName", "firstName"],
  ["family_name", "lastName"],
  ["Please enter your email ID", "email"],
  ["jobTitle", "jobTitle"],
  ["What is your given name?", "firstName"],
  ["Family name", "lastName"],
  ["Where did you complete your graduation?", "university"],
  ["How can we contact you over email?", "email"],
  ["What is your current designation?", "currentJobTitle"],
  ["How long have you been working?", "yearsOfExperience"],
  ["Which organization are you currently working for?", "currentCompany"],
  ["How should we reach you by telephone?", "phone"],
  ["Where are you employed at present?", "currentCompany"],
  ["What academic institution did you attend?", "university"],
  ["What position do you currently hold?", "currentJobTitle"],
];

test("V1 supported labels with local INT8 MiniLM", async () => {
  runtime.env.allowRemoteModels = false;
  runtime.env.localModelPath = "node_modules/.cache/applyease/";
  const index = await readFile("node_modules/.cache/applyease/aliases.json", "utf8");
  const predict = await createPredictor(runtime, JSON.parse(index));
  const predictions = await recognize(cases.map(([label]) => label), predict);
  const rows = cases.map(([label, expected]) => ({
    label, expected, actual: predictions[label] ?? null,
    source: matchAlias(label) ? "exact" : "model",
  }));
  const hits = rows.filter(row => row.actual === row.expected);
  const errors = rows.filter(row => row.actual && row.actual !== row.expected);
  const percent = (a, b) => (100 * a / b).toFixed(1) + "%";
  for (const source of ["exact", "model"]) {
    const total = rows.filter(row => row.source === source).length;
    const correct = hits.filter(row => row.source === source).length;
    console.log(source, correct, "/", total, percent(correct, total));
  }
  console.log("Supported accuracy", hits.length, "/", rows.length, percent(hits.length, rows.length));
  console.table(rows.filter(row => row.actual !== row.expected));
  assert.deepEqual(errors, []);
  assert.ok(hits.length >= 28, "Regression below the original 28/30 supported matches");
});
