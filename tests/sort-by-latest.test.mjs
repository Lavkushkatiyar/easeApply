import assert from "node:assert/strict";
import test from "node:test";
import { sortByLatest } from "../src/utils/sort_by_latest.ts";

test("sorts entries by start date from latest to earliest", () => {
  const entries = [
    { startDate: "2021-01-01", endDate: "2022-01-01", title: "Older" },
    { startDate: "2024-06-01", endDate: "", title: "Newest" },
    { startDate: "2023-03-15", endDate: "2024-05-01", title: "Middle" },
  ];

  assert.deepEqual(
    sortByLatest(entries).map(({ title }) => title),
    ["Newest", "Middle", "Older"],
  );
});

test("does not mutate the input array", () => {
  const entries = [
    { startDate: "2020-01-01", endDate: "", title: "Earlier" },
    { startDate: "2022-01-01", endDate: "", title: "Later" },
  ];
  const originalOrder = [...entries];

  const sorted = sortByLatest(entries);

  assert.deepEqual(entries, originalOrder);
  assert.notStrictEqual(sorted, entries);
});

test("preserves input order for entries with the same start date", () => {
  const entries = [
    { startDate: "2022-01-01", endDate: "", title: "First" },
    { startDate: "2022-01-01", endDate: "", title: "Second" },
  ];

  assert.deepEqual(
    sortByLatest(entries).map(({ title }) => title),
    ["First", "Second"],
  );
});

test("returns an empty array for empty input", () => {
  assert.deepEqual(sortByLatest([]), []);
});
