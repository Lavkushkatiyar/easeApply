// Common skills across technical, business, and customer-facing roles.
const skillCatalog: Record<string, string[]> = {
  "Account Management": [],
  Accounting: [],
  "Active Listening": [],
  Agile: [],
  "Amazon Web Services": ["AWS"],
  Angular: [],
  AutoCAD: [],
  Azure: ["Microsoft Azure"],
  "Business Analysis": [],
  "C#": ["C Sharp"],
  "C++": ["CPP"],
  Communication: [],
  "Conflict Resolution": [],
  "Content Writing": [],
  CSS: [],
  "Customer Service": ["Customer Support"],
  "Data Analysis": ["Data Analytics"],
  Docker: [],
  Excel: ["Microsoft Excel", "MS Excel"],
  Figma: [],
  "Financial Modeling": [],
  Git: [],
  "Google Cloud": ["GCP", "Google Cloud Platform"],
  "Google Sheets": [],
  HTML: [],
  Java: [],
  JavaScript: ["JS"],
  Jira: [],
  Kubernetes: ["K8s"],
  Leadership: [],
  Linux: [],
  "Machine Learning": ["ML"],
  "Microsoft Office": ["MS Office"],
  MongoDB: [],
  Negotiation: [],
  "Next.js": ["NextJS"],
  "Node.js": ["Node", "NodeJS"],
  "Operations Management": [],
  PostgreSQL: ["Postgres"],
  "Power BI": ["PowerBI", "Microsoft Power BI"],
  "Problem Solving": [],
  "Product Management": [],
  "Project Management": [],
  Python: [],
  React: ["React.js", "ReactJS"],
  "React Native": [],
  Recruiting: ["Recruitment"],
  Salesforce: [],
  Scrum: [],
  SEO: ["Search Engine Optimization"],
  SQL: [],
  Tableau: [],
  Teamwork: [],
  "Technical Writing": [],
  Terraform: [],
  "Time Management": [],
  TypeScript: ["TS"],
  "UX Design": ["User Experience Design"],
  "Vue.js": ["Vue", "VueJS"],
};

function normalizeSkill(value: string): string {
  return value.normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase();
}

const namesByAlias = new Map(
  Object.entries(skillCatalog).flatMap(([name, aliases]) =>
    [name, ...aliases].map(alias => [normalizeSkill(alias), name] as const),
  ),
);

export function canonicalSkill(value: string): string {
  return namesByAlias.get(normalizeSkill(value)) ?? value.trim();
}

export function skillKey(value: string): string {
  return normalizeSkill(canonicalSkill(value));
}

export function uniqueSkills(skills: Iterable<string>): string[] {
  return [...new Map(Array.from(skills, skill => [skillKey(skill), canonicalSkill(skill)])).values()]
    .filter(Boolean);
}

export function skillSearchTerms(skill: string): string[] {
  return [skill, ...(Object.hasOwn(skillCatalog, skill) ? skillCatalog[skill] : [])];
}

export function suggestSkills(query: string, skills: Set<string>): string[] {
  const search = normalizeSkill(query);
  const selected = new Set([...skills].map(skillKey));

  return Object.entries(skillCatalog)
    .filter(([name, aliases]) => !selected.has(skillKey(name)) &&
      [name, ...aliases].some(label => normalizeSkill(label).includes(search)))
    .slice(0, 8)
    .map(([name]) => name);
}
