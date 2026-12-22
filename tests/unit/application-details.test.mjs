import assert from "node:assert/strict";
import test from "node:test";
import { detectApplicationDetails } from "../../src/content/application-details.ts";

const pageWith = (...blocks) => ({
  querySelectorAll: selector => selector === 'script[type="application/ld+json"]'
    ? blocks.map(textContent => ({ textContent })) : [],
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

test("extracts separate company and role summaries from the selected JobPosting", () => {
  const description = "Build APIs for hospital teams. ".repeat(100);
  const page = pageWith(JSON.stringify({
    "@type": "JobPosting",
    title: "Backend Intern",
    description,
    hiringOrganization: { name: "EaseOps", description: "  Software for\n hospital operations. " },
  }));

  assert.deepEqual(detectApplicationDetails(page), {
    title: "Backend Intern",
    company: "EaseOps",
    companySummary: "Software for hospital operations.",
    roleSummary: description.slice(0, 2_000).trimEnd(),
  });
});

test("reads Wellfound summaries tied to the visible application and ignores another posting's metadata", () => {
  const visibleHeader = {
    getClientRects: () => [{}],
    querySelector(selector) {
      if (selector === ':scope > h4[class*="styles_jobTitle__"]') return { textContent: " Backend Intern " };
      if (selector === 'h3[class*="styles_startupName__"] a[href^="/company/"]') return { textContent: " EaseOps " };
      return null;
    },
  };
  const hiddenHeader = { getClientRects: () => [] };
  const companyLink = (name, summary) => ({ textContent: name, parentElement: {
    nextElementSibling: { matches: selector => selector === "span", textContent: summary },
  } });
  const jobDetail = (heading, description) => ({ querySelector: selector =>
    selector === "h1" ? { textContent: heading } : { innerText: description },
  });
  const page = {
    location: { hostname: "wellfound.com" },
    querySelectorAll: selector => ({
      'div:has(> h4[class*="styles_jobTitle__"])': [hiddenHeader, visibleHeader],
      '[data-testid="startup-header"] a[href^="/company/"]': [
        companyLink("Other Company", "Unrelated employer description."),
        companyLink("EaseOps", "Software for hospital operations."),
      ],
      '[data-test="JobDetail"]': [
        jobDetail("Backend Intern at Other Company", "Unrelated role description."),
        jobDetail("Backend Intern at EaseOps", "Design and build APIs for hospital teams."),
      ],
      'script[type="application/ld+json"]': [{ textContent: JSON.stringify({
        "@type": "JobPosting",
        title: "Backend Intern",
        description: "Unrelated role description.",
        hiringOrganization: { name: "Other Company", description: "Unrelated employer description." },
      }) }],
    })[selector] ?? [],
  };

  assert.deepEqual(detectApplicationDetails(page), {
    title: "Backend Intern",
    company: "EaseOps",
    companySummary: "Software for hospital operations.",
    roleSummary: "Design and build APIs for hospital teams.",
  });
});
