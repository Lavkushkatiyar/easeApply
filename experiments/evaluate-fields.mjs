// Node 24. Run with node experiments/evaluate-fields.mjs for the offline alias checks.
// Optional --model requires @huggingface/transformers@3.8.1 and MiniLM weights.
import assert from "node:assert/strict";
import { cleanQuery, fieldDefinitions, matchAlias } from "../src/content/field-aliases.ts";

const samples = [
  ["First Name*", "firstName"], ["Last Name *", "lastName"], ["Email*", "email"],
  ["School", "university"], ["Degree", "degree"], ["LinkedIn Profile", "linkedin"],
  ["Website", "portfolio"], ["Full name✱", "fullName"], ["Phone ✱", "phone"],
  ["LinkedIn URL", "linkedin"], ["GitHub URL", "github"], ["Current company", "currentCompany"],
  ["School or University", "university"], ["Field of Study", "fieldOfStudy"],
  ["Mobile Phone *", "phone"], ["givenName", "firstName"], ["family_name", "lastName"],
  ["Please enter your email ID", "email"], ["jobTitle", "jobTitle"],
  ["What is your given name?", "firstName"], ["Family name", "lastName"],
  ["Where did you complete your graduation?", "university"],
  ["How can we contact you over email?", "email"],
  ["What is your current designation?", "currentJobTitle"],
  ["How long have you been working?", "yearsOfExperience"],
  ["Which organization are you currently working for?", "currentCompany"],
  ["What is your favourite food?", null], ["Are you willing to relocate?", null],
  ["What is your paternal surname?", null],
  ["How should we reach you by telephone?", "phone"],
  ["Where are you employed at present?", "currentCompany"],
  ["What academic institution did you attend?", "university"],
  ["What is your expected salary?", null], ["What position do you currently hold?", "currentJobTitle"],
  ["Please provide your date of birth.", null],
  ["Middle Name", null], ["Current Salary", null], ["Resume/CV", null],
  ["Emergency contact phone", null], ["Reference email address", null],
  ["Recruiter name", null], ["Previous employer", null], ["Desired job title", null],
  ["Start date", null], ["End date", null], ["Manager LinkedIn profile", null],
  ["Phone country code", null], ["Graduation year", null], ["Current location", null],
  ["GitHub username", null], ["Company website", null], ["Preferred first name", null],
];

const results = samples.map(([query, expected]) => {
  const exact = matchAlias(query) ?? null;
  if (exact) assert.equal(exact, expected, query);
  return { query, expected, exact, predicted: exact };
});

if (process.argv.includes("--model")) {
  const { pipeline, cos_sim, env } = await import("@huggingface/transformers");
  if (process.env.MODEL_DIR) {
    env.localModelPath = process.env.MODEL_DIR;
    env.allowRemoteModels = false;
  }
  const extract = await pipeline("feature-extraction", "Xenova/all-MiniLM-L6-v2", { dtype: "int8" });
  const embed = async texts => (await extract(texts, { pooling: "mean", normalize: true })).tolist();
  const aliases = Object.entries(fieldDefinitions).flatMap(([key, labels]) =>
    labels.map(label => ({ key, label })));
  const vectors = await embed(aliases.map(item => item.label));
  for (const row of results.filter(item => !item.exact)) {
    const [vector] = await embed([cleanQuery(row.query)]);
    const scores = new Map();
    aliases.forEach(({ key }, i) => {
      scores.set(key, Math.max(scores.get(key) ?? -1, cos_sim(vector, vectors[i])));
    });
    const [[key, score], [, second]] = [...scores].sort((a, b) => b[1] - a[1]);
    if (score >= 0.4 && score - second >= 0.08) row.predicted = key;
  }
}

const accepted = results.filter(row => row.predicted);
const errors = accepted.filter(row => row.expected !== row.predicted);
console.table(results.filter(row => !row.exact));
console.log({
  total: results.length, supported: results.filter(row => row.expected).length,
  exact: results.filter(row => row.exact).length, correct: accepted.length - errors.length,
  incorrect: errors.length, skipped: results.length - accepted.length,
});
assert.equal(results.filter(row => row.exact).length, 22);
