import assert from "node:assert/strict";
import test from "node:test";
import { nextDate, previousDate } from "../../src/utils/date.ts";

test("date range helpers move across leap days", () => {
  assert.equal(nextDate("2024-02-28"), "2024-02-29");
  assert.equal(previousDate("2024-03-01"), "2024-02-29");
});

test("date range helpers return undefined for missing or invalid dates", () => {
  assert.equal(nextDate(""), undefined);
  assert.equal(previousDate("2024-02-30"), undefined);
});
