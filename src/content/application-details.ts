export interface ApplicationDetails {
  title: string;
  company: string;
  companySummary?: string;
  roleSummary?: string;
}

export const isWellfoundHostname = (hostname: string | undefined): boolean =>
  hostname === "wellfound.com" || hostname === "www.wellfound.com";
interface JobHeaderSelectors {
  header: string;
  roleTitle: string;
  companyName: string;
}


const isRecord = (value: unknown): value is Record<string, unknown> => {
  return typeof value === "object" && value !== null;
}

const readText = (value: unknown): string => {
  return typeof value === "string" ? value.trim() : "";
}

const limitSummary = (text: string): string | undefined =>
  text.replace(/\s+/g, " ").trim().slice(0, 2_000).trimEnd() || undefined;

function readDescription(page: Document, value: unknown): string | undefined {
  const text = readText(value);
  if (!/<[a-z!/]|&(?:#\d+|#x[\da-f]+|[a-z]+);/i.test(text)) return limitSummary(text);

  const template = page.createElement("template");
  template.innerHTML = text.replace(/<br\s*\/?>|<\/(?:div|p|li|h[1-6])\s*>/gi, "$& ");
  template.content.querySelectorAll("script, style, noscript").forEach(element => element.remove());
  return limitSummary(template.content.textContent ?? "");
}

const collectPostings = (page: Document, value: unknown, postings: ApplicationDetails[]): void => {
  if (Array.isArray(value)) {
    for (const entry of value) collectPostings(page, entry, postings);
    return;
  }
  if (!isRecord(value)) return;

  const types = Array.isArray(value["@type"]) ? value["@type"] : [value["@type"]];
  if (types.some(type => typeof type === "string" && /^(?:https?:\/\/schema\.org\/)?JobPosting$/.test(type))) {
    const title = readText(value.title);
    const organization = value.hiringOrganization;
    const company = isRecord(organization) ? readText(organization.name) : "";
    const companySummary = isRecord(organization) ? readDescription(page, organization.description) : undefined;
    const roleSummary = readDescription(page, value.description);
    if (title || company) postings.push({
      title, company,
      ...(companySummary && { companySummary }),
      ...(roleSummary && { roleSummary }),
    });
  }

  collectPostings(page, value["@graph"], postings);
  collectPostings(page, value.mainEntity, postings);
}
const jobHeaderSelectorsByHostname = new Map<string, JobHeaderSelectors>([
  ["wellfound.com", {
    header: 'div:has(> h4[class*="styles_jobTitle__"])',
    roleTitle: ':scope > h4[class*="styles_jobTitle__"]',
    companyName: 'h3[class*="styles_startupName__"] a[href^="/company/"]',
  }],
]);

export const readJobDetailsFromHeader = (page: Document): ApplicationDetails | undefined => {
  const hostname = page.location?.hostname.replace(/^www\./, "");
  const selectors = hostname ? jobHeaderSelectorsByHostname.get(hostname) : undefined;
  if (!selectors) return undefined;

  let jobDetails: ApplicationDetails | undefined;

  for (const jobHeader of page.querySelectorAll(selectors.header)) {
    if (!jobHeader.getClientRects().length) continue;

    const roleTitle = readText(jobHeader.querySelector(selectors.roleTitle)?.textContent);
    const companyName = readText(jobHeader.querySelector(selectors.companyName)?.textContent);
    if (!roleTitle || !companyName) continue;

    if (jobDetails && (jobDetails.title !== roleTitle || jobDetails.company !== companyName)) {
      return undefined;
    }

    jobDetails = { title: roleTitle, company: companyName };
  }

  return jobDetails;
};

const sameText = (left: string, right: string): boolean =>
  left.replace(/\s+/g, " ").trim().toLowerCase() === right.replace(/\s+/g, " ").trim().toLowerCase();

function uniqueSummary(summaries: Array<string | undefined>): string | undefined {
  const values = new Set(summaries.filter(Boolean));
  return values.size === 1 ? [...values][0] : undefined;
}

function readWellfoundSummaries(page: Document, application: ApplicationDetails) {
  const matchingCompanyLinks = Array.from(page.querySelectorAll('[data-testid="startup-header"] a[href^="/company/"]'))
    .filter(link => sameText(readText(link.textContent), application.company));
  const companySummary = uniqueSummary(matchingCompanyLinks.map(link => {
    const tagline = link.parentElement?.nextElementSibling;
    return tagline?.matches("span") ? limitSummary(tagline.textContent ?? "") : undefined;
  }));

  const roleDetails = Array.from(page.querySelectorAll('[data-test="JobDetail"]')).filter(detail => {
    const heading = readText(detail.querySelector("h1")?.textContent);
    return sameText(heading, `${application.title} at ${application.company}`) ||
      (matchingCompanyLinks.length > 0 && sameText(heading, application.title));
  });
  const roleSummary = uniqueSummary(roleDetails.map(detail => {
    const body = detail.querySelector<HTMLElement>('[class*="styles_body__"]');
    return limitSummary(body?.innerText ?? body?.textContent ?? "");
  }));
  return { companySummary, roleSummary };
}

export const detectApplicationDetails = (root: Document = document): ApplicationDetails | undefined => {
  const postings: ApplicationDetails[] = [];

  for (const script of root.querySelectorAll('script[type="application/ld+json"]')) {
    try {
      collectPostings(root, JSON.parse(script.textContent ?? ""), postings);
    } catch {
      // A malformed metadata block does not prevent scanning the page.
    }
  }

  const [first] = postings;
  const metadata = first && postings.every(
    ({ title, company }) => title === first.title && company === first.company,
  ) ? first : undefined;

  const application = readJobDetailsFromHeader(root) ?? metadata;
  if (!application) return;
  const matchingPostings = postings.filter(({ title, company }) =>
    sameText(title, application.title) && sameText(company, application.company),
  );
  const visible = isWellfoundHostname(root.location?.hostname) && application.title && application.company
    ? readWellfoundSummaries(root, application)
    : undefined;
  const companySummary = uniqueSummary(matchingPostings.map(posting => posting.companySummary)) ?? visible?.companySummary;
  const roleSummary = uniqueSummary(matchingPostings.map(posting => posting.roleSummary)) ?? visible?.roleSummary;

  return {
    title: application.title, company: application.company,
    ...(companySummary && { companySummary }),
    ...(roleSummary && { roleSummary }),
  };
};
