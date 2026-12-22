export interface ApplicationDetails {
  title: string;
  company: string;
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

const collectPostings = (value: unknown, postings: ApplicationDetails[]): void => {
  if (Array.isArray(value)) {
    for (const entry of value) collectPostings(entry, postings);
    return;
  }
  if (!isRecord(value)) return;

  const types = Array.isArray(value["@type"]) ? value["@type"] : [value["@type"]];
  if (types.some(type => typeof type === "string" && /^(?:https?:\/\/schema\.org\/)?JobPosting$/.test(type))) {
    const title = readText(value.title);
    const organization = value.hiringOrganization;
    const company = isRecord(organization) ? readText(organization.name) : "";
    if (title || company) postings.push({ title, company });
  }

  collectPostings(value["@graph"], postings);
  collectPostings(value.mainEntity, postings);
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
export const detectApplicationDetails = (root: Document = document): ApplicationDetails | undefined => {
  const postings: ApplicationDetails[] = [];

  for (const script of root.querySelectorAll('script[type="application/ld+json"]')) {
    try {
      collectPostings(JSON.parse(script.textContent ?? ""), postings);
    } catch {
      // A malformed metadata block does not prevent scanning the page.
    }
  }

  const [first] = postings;
  const metadata = first && postings.every(
    ({ title, company }) => title === first.title && company === first.company,
  ) ? first : undefined;

  if (metadata?.title && metadata.company) return metadata;

  return readJobDetailsFromHeader(root) ?? metadata;
};
