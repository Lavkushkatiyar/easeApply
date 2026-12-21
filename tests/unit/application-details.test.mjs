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

test("reads the role and company from a visible Wellfound application header without job metadata", () => {
  const visibleHeader = {
    getClientRects: () => [{}],
    querySelector(selector) {
      if (selector === ':scope > h4[class*="styles_jobTitle__"]') return { textContent: " Backend Intern " };
      if (selector === 'h3[class*="styles_startupName__"] a[href^="/company/"]') return { textContent: " EaseOps " };
      return null;
    },
  };
  const hiddenHeader = { getClientRects: () => [] };
  const page = {
    location: { hostname: "wellfound.com" },
    querySelectorAll(selector) {
      return selector === 'div:has(> h4[class*="styles_jobTitle__"])' ? [hiddenHeader, visibleHeader] : [];
    },
  };

  assert.deepEqual(detectApplicationDetails(page), {
    title: "Backend Intern",
    company: "EaseOps",
  });
});
