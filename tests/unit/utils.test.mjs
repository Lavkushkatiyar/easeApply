import assert from "node:assert/strict";
import test from "node:test";
import { cleanQuery, normalizeText } from "../../src/utils/utils.ts";

test("normalizes camel case, punctuation, and brand names in field labels", () => {
  assert.equal(normalizeText("  FirstName *"), "first name");
  assert.equal(normalizeText("LinkedIn / GitHub"), "linkedin github");
  assert.equal(normalizeText("Ｃｏｕｎｔｒｙ"), "country");
});

test("removes question prefixes without modifying labels that have none", () => {
  assert.equal(cleanQuery("Please enter your email address:"), "email address");
  assert.equal(cleanQuery("What's your phone number?"), "phone number");
  assert.equal(cleanQuery("Current employer"), "current employer");
});
