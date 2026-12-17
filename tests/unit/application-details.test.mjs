import assert from "node:assert/strict";
import test from "node:test";
import { detectApplicationDetails } from "../../src/content/application-details.ts";

const pageWith = (...blocks) => ({
  querySelectorAll: () => blocks.map(textContent => ({ textContent })),
});

test("reads the role and employer from a JobPosting graph and skips malformed JSON", () => {
  const page = pageWith("{", JSON.stringify({
    "@graph": [
      { "@type": "Organization", name: "Site operator" },
      {
        "@type": ["Thing", "https://schema.org/JobPosting"],
        title: " Platform Engineer ",
        hiringOrganization: { name: " Example Company " },
      },
    ],
  }));
  assert.deepEqual(detectApplicationDetails(page), {
    title: "Platform Engineer",
    company: "Example Company",
  });
});

test("falls back when a page has no job metadata or lists several different roles", () => {
  assert.equal(detectApplicationDetails(pageWith('{"@type":"WebPage","title":"Careers"}')), undefined);

  const page = pageWith(JSON.stringify([
    { "@type": "JobPosting", title: "Designer" },
    { "@type": "JobPosting", title: "Engineer" },
  ]));
  assert.equal(detectApplicationDetails(page), undefined);
});
