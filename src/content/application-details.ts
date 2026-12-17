export interface ApplicationDetails {
  title: string;
  company: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function readText(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function collectPostings(value: unknown, postings: ApplicationDetails[]): void {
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

export function detectApplicationDetails(root: ParentNode = document): ApplicationDetails | undefined {
  const postings: ApplicationDetails[] = [];

  for (const script of root.querySelectorAll('script[type="application/ld+json"]')) {
    try {
      collectPostings(JSON.parse(script.textContent ?? ""), postings);
    } catch {
      // A malformed metadata block does not prevent scanning the page.
    }
  }

  const [first] = postings;
  if (first && postings.every(({ title, company }) => title === first.title && company === first.company)) {
    return first;
  }
}
