import { extractProjects, type ResumeProject } from "./projects";
export type ResumeResult = {
    name: string | null;
    email: string | null;
    phone: string | null;
    skills: string[];
    education: EducationItem[];
    experience: ExperienceItem[];
    projects: ResumeProject[];
    linkedin: string | null;
    github: string | null;
};

export type EducationItem = {
    degree: string | null;
    institution: string | null;
    field: string | null;
    dates: string | null;
};

export type ExperienceItem = {
    company: string | null;
    role: string | null;
    dates: string | null;
    description: string[];
};

export const SKILL_TAXONOMY: Record<string, string[]> = {
    JavaScript: ["javascript", "js", "ecmascript"],
    TypeScript: ["typescript", "ts"],
    React: ["react", "reactjs", "react.js"],
    "Next.js": ["next.js", "nextjs", "next"],
    "Node.js": ["node", "nodejs", "node.js"],
    Express: ["express", "express.js", "expressjs"],
    Python: ["python"],
    Java: ["java"],
    "C++": ["c++", "cpp"],
    "C#": ["c#", "csharp"],
    C: ["c"],
    Go: ["golang", "go"],
    Rust: ["rust"],
    PHP: ["php"],
    Ruby: ["ruby", "ruby on rails", "rails"],
    SQL: ["sql"],
    PostgreSQL: ["postgres", "postgresql", "pgvector"],
    MySQL: ["mysql"],
    MongoDB: ["mongodb", "mongo"],
    Redis: ["redis"],
    Prisma: ["prisma", "prisma orm"],
    Docker: ["docker"],
    Kubernetes: ["kubernetes", "k8s"],
    AWS: ["aws", "amazon web services"],
    Azure: ["azure", "microsoft azure"],
    GCP: ["gcp", "google cloud", "google cloud platform"],
    Git: ["git"],
    "GitHub Actions": ["github actions"],
    "CI/CD": ["ci/cd", "ci-cd", "cicd"],
    "REST APIs": ["rest", "rest api", "rest apis", "restful api", "restful apis"],
    GraphQL: ["graphql"],
    WebSockets: ["websockets", "websocket", "socket.io"],
    HTML: ["html", "html5"],
    CSS: ["css", "css3"],
    "Tailwind CSS": ["tailwind", "tailwind css", "tailwindcss"],
    Figma: ["figma"],
    Tableau: ["tableau"],
    Pandas: ["pandas"],
    NumPy: ["numpy"],
    TensorFlow: ["tensorflow"],
    PyTorch: ["pytorch"],
    "scikit-learn": ["scikit-learn", "sklearn"],
    Vitest: ["vitest"],
    Jest: ["jest"],
    FastAPI: ["fastapi"],
    Linux: ["linux", "unix"],
};

const SKILL_ALIASES = new Map(
    Object.entries(SKILL_TAXONOMY).flatMap(([canonical, aliases]) =>
        [canonical, ...aliases].map(alias =>
            [alias.toLowerCase(), canonical] as const,
        ),
    ),
);

const AMBIGUOUS_ALIASES = new Set([
    "c", "r", "go", "next", "rest", "node", "express",
]);

function extractKnownSkills(text: string): string[] {
    return Object.entries(SKILL_TAXONOMY)
        .filter(([, aliases]) =>
            aliases.some(alias => {
                if (AMBIGUOUS_ALIASES.has(alias.toLowerCase())) {
                    return false;
                }

                const escaped = alias.replace(
                    /[.*+?^${}()|[\]\\]/g,
                    "\\$&",
                );

                const pattern = new RegExp(
                    `(?:^|[^a-z0-9+#])${escaped}(?=$|[^a-z0-9+#])`,
                    "i",
                );

                return pattern.test(text);
            }),
        )
        .map(([canonical]) => canonical);
}

const SKILL_CATEGORY_REGEX =
    /^[a-zA-Z][a-zA-Z0-9 &/+-]{0,40}\s*:\s*/;

function groupSkillLines(lines: string[]): string[] {
    const groups: string[] = [];
    let currentGroup = "";

    for (const line of lines) {
        if (SKILL_CATEGORY_REGEX.test(line)) {
            if (currentGroup) groups.push(currentGroup);
            currentGroup = line.replace(SKILL_CATEGORY_REGEX, "");
        } else if (currentGroup) {
            currentGroup += ` ${line}`;
        } else {
            groups.push(line);
        }
    }

    if (currentGroup) groups.push(currentGroup);

    return groups;
}

function extractListedSkills(lines: string[]): string[] {
    return groupSkillLines(lines)
        .flatMap(group =>
            group.replace(/[()]/g, ",").split(/[,;•|]/),
        )
        .map(clean)
        .filter(Boolean)
        .map(skill =>
            SKILL_ALIASES.get(skill.toLowerCase()) ?? skill,
        );
}

function extractSkills(
    text: string,
    skillLines: string[],
): string[] {
    const skills = [
        ...extractListedSkills(skillLines),
        ...extractKnownSkills(text),
    ];

    const uniqueSkills = new Map<string, string>();

    for (const skill of skills) {
        const key = skill.toLowerCase();

        if (!uniqueSkills.has(key)) {
            uniqueSkills.set(key, skill);
        }
    }

    return Array.from(uniqueSkills.values());
}

const ROLE_REGEX =
    /\b(?:engineer|developer|scientist|manager|analyst|designer|intern|lead|consultant|architect|specialist|officer|assistant|member|contributor|trainee|associate)\b/i;
const sectionAliases: Record<string, RegExp> = {
    skills: /^(?:technical\s+)?(?:skills|technical\s+skills|core\s+competencies|technologies|tools\s+&?\s+technologies|skills\s+&?\s+tools)\s*:??$/i,
    experience: /^(?:professional\s+|work\s+)?(?:experience|employment|work\s+history|career\s+history|internships|industry\s+experience)\s*:??$/i,
    education: /^(?:education|academic\s+background|academic\s+qualifications|qualifications|educational\s+background|studies)\s*:??$/i,
    projects: /^(?:selected\s+|key\s+|featured\s+|personal\s+|academic\s+|technical\s+|software\s+)?projects\s*:?$/i,
    certifications: /^(?:certifications|licenses\s+&?\s+certifications|certificates|courses)\s*:??$/i,
    profiles: /^(?:profiles|links|social\s+links|online\s+presence|contact|contact\s+information)\s*:??$/i,
    summary: /^(?:summary|professional\s+summary|profile|about\s+me|career\s+objective|objective)\s*:??$/i,
    publications: /^(?:publications|research|patents|awards|honors|achievements)\s*:??$/i,
};

function clean(value: string) {
    return value.replace(/[\u00a0\t]+/g, " ").replace(/[ ]{2,}/g, " ").trim();
}

function linesOf(text: string) {
    return text
        .replace(/\r/g, "")
        .replace(/--\s*\d+\s+of\s+\d+\s*--/gi, "")
        .replace(/Page\s+\d+\s+of\s+\d+/gi, "")
        .split("\n")
        .map(clean)
        .filter(Boolean);
}

function normalizeUrl(value: string, kind: "linkedin" | "github") {
    const match = value.match(new RegExp(`(?:https?:\\/\\/)?(?:www\\.)?${kind}\\.com\\/[a-zA-Z0-9_.-]+(?:\\/[a-zA-Z0-9_.-]+)*`, "i"));
    if (!match) return null;
    const pathWithoutProtocol = match[0].replace(/^https?:\/\//i, "").replace(/^www\./i, "").replace(/[.,;)]+$/, "");
    return `https://${pathWithoutProtocol}`;
}

function extractEmail(text: string) {
    return text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)?.[0]?.toLowerCase() ?? null;
}

function extractPhone(text: string) {
    const candidates = text.match(/(?:\+?\d{1,3}[-.\s]?)?\(?\d{2,4}\)?[-.\s]?\d{3,4}[-.\s]?\d{3,4}/g) ?? [];
    for (const candidate of candidates) {
        const digits = candidate.replace(/\D/g, "");
        if (digits.length >= 8 && digits.length <= 15 && !/^(?:19|20)\d{2}/.test(digits)) {
            return clean(candidate);
        }
    }
    return null;
}

function extractName(lines: string[], email: string | null) {
    const emailIndex = email ? lines.findIndex((line) => line.toLowerCase().includes(email)) : -1;
    const searchLimit = emailIndex >= 0 ? Math.min(emailIndex + 1, 8) : Math.min(lines.length, 8);
    const candidates = lines.slice(0, searchLimit).filter((line) => {
        if (line.length < 3 || line.length > 50) return false;
        if (/[@:/|•*▪●]|\d{3,}/.test(line)) return false;
        if (/resume|curriculum\s+vitae|profile|summary|objective|software|engineer|developer|scientist|manager|intern|full-stack|frontend|backend/i.test(line)) return false;
        return /^[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ .'-]+$/.test(line);
    });
    return candidates.sort((a, b) => b.split(/\s+/).length - a.split(/\s+/).length)[0] ?? (candidates[0] || null);
}

function sectioned(lines: string[]) {
    const sections: Record<string, string[]> = { header: [] };
    let current = "header";
    for (const line of lines) {
        const matched = Object.entries(sectionAliases).find(([, pattern]) => pattern.test(line));
        if (matched) {
            current = matched[0];
            sections[current] ??= [];
            continue;
        }
        sections[current] ??= [];
        sections[current].push(line);
    }
    return sections;
}



function extractDates(value: string) {
    return (
        value.match(/(?:(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{4}|\d{4})\s*(?:-|–|to)\s*(?:(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{4}|\d{4}|present|current)/i)?.[0] ??
        value.match(/\b(?:19|20)\d{2}\s*[-–]\s*(?:\b(?:19|20)\d{2}\b|present|current)/i)?.[0] ??
        null
    );
}

const DEGREE_REGEX = /\b(?:B\.?Tech|B\.?E\.?|B\.?S\.?|B\.?Sc|B\.?A\.?|B\.?Com|BCA(?:\s*\(Honou?rs?\))?|M\.?Tech|M\.?E\.?|M\.?S\.?|M\.?Sc|M\.?A\.?|M\.?Com|MCA|MBA|Ph\.?D\.?|Bachelor(?:'s)?(?:\s+of\s+[A-Za-z\s]+)?|Master(?:'s)?(?:\s+of\s+[A-Za-z\s]+)?|Doctor(?:ate)?|Diploma)\b/i;
const INSTITUTION_REGEX = /\b(?:University|College|Institute|School|Academy|Polytechnic|IIT|NIT|BITS|Campus)\b/i;

function extractEducation(lines: string[]) {
    const items: EducationItem[] = [];
    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const hasDegree = DEGREE_REGEX.test(line);
        const hasInst = INSTITUTION_REGEX.test(line);
        const dates = extractDates(line) ?? (lines[i + 1] ? extractDates(lines[i + 1]) : null);

        if (hasDegree || hasInst) {
            let degree: string | null = null;
            let institution: string | null = null;
            let field: string | null = null;

            if (hasDegree && hasInst) {
                degree = line.match(DEGREE_REGEX)?.[0] || null;
                institution = line.split(/,|—| - /).find((p) => INSTITUTION_REGEX.test(p))?.trim() || null;
            } else if (hasDegree) {
                degree = line.match(DEGREE_REGEX)?.[0] || line;
                const nextOrPrev = [lines[i - 1], lines[i + 1]].find((l) => l && INSTITUTION_REGEX.test(l));
                if (nextOrPrev) {
                    institution = nextOrPrev.split(/,|—| - /).find((p) => INSTITUTION_REGEX.test(p))?.trim() || nextOrPrev;
                }
            } else if (hasInst) {
                institution = line.split(/,|—| - /).find((p) => INSTITUTION_REGEX.test(p))?.trim() || line;
                const nextOrPrev = [lines[i + 1], lines[i - 1]].find((l) => l && DEGREE_REGEX.test(l));
                if (nextOrPrev) {
                    degree = nextOrPrev.match(DEGREE_REGEX)?.[0] || nextOrPrev;
                }
            }

            // Check field of study
            const checkLines = [line, lines[i + 1]].filter(Boolean);
            for (const cl of checkLines) {
                const afterComma = cl.split(/,\s*/);
                if (afterComma.length > 1) {
                    const candidate = afterComma[afterComma.length - 1].replace(dates || "", "").trim();
                    if (candidate && !DEGREE_REGEX.test(candidate) && !INSTITUTION_REGEX.test(candidate) && candidate.length > 2 && candidate.length < 50) {
                        field = candidate;
                        break;
                    }
                }
                const fieldMatch = cl.match(/\b(?:in|of)\s+([A-Za-z &/-]{3,40})/i);
                if (fieldMatch && !INSTITUTION_REGEX.test(fieldMatch[1]) && !DEGREE_REGEX.test(fieldMatch[1])) {
                    field = fieldMatch[1].trim();
                    break;
                }
            }

            if (degree || institution) {
                items.push({
                    degree: degree ? clean(degree.replace(dates || "", "").replace(/^[,\s—–-]+|[,\s—–-]+$/g, "")) : null,
                    institution: institution ? clean(institution.replace(dates || "", "").replace(/^[,\s—–-]+|[,\s—–-]+$/g, "")) : null,
                    field: field ? clean(field.replace(dates || "", "")) : null,
                    dates,
                });
            }
        }
    }

    // Deduplicate entries
    return items
        .filter(
            (item, index, array) =>
                index ===
                array.findIndex(
                    (candidate) =>
                        (candidate.institution && candidate.institution === item.institution) ||
                        (candidate.degree && candidate.degree === item.degree && candidate.dates === item.dates)
                )
        )
        .slice(0, 6);
}

const BULLET_REGEX = /^[\s•▪●*–—\u2022\u25CF\u25AA\u25E6\u2043-]+\s*/;

function getCompanyRoleHeading(
    company: string,
    roleLine?: string,
): string | null {
    if (!company || !roleLine) return null;

    if (
        BULLET_REGEX.test(company) ||
        extractDates(company) ||
        company.length > 100 ||
        /[.!?]$/.test(company)
    ) {
        return null;
    }

    const dates = extractDates(roleLine);

    if (!dates || !ROLE_REGEX.test(roleLine)) {
        return null;
    }

    const role = roleLine.replace(dates, "").trim();

    if (/[|—]|\s[-–]\s/.test(role)) {
        return null;
    }

    return `${company} | ${role} | ${dates}`;
}

function normalizeExperienceLines(lines: string[]): string[] {
    const normalized: string[] = [];
    let index = 0;

    while (index < lines.length) {
        const heading = getCompanyRoleHeading(
            lines[index],
            lines[index + 1],
        );

        normalized.push(heading ?? lines[index]);

        index += heading ? 2 : 1;
    }

    return normalized;
}

function extractExperience(rawLines: string[]) {
    const lines = normalizeExperienceLines(rawLines);
    const entries: ExperienceItem[] = [];
    let current: ExperienceItem | null = null;

    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const isBullet = BULLET_REGEX.test(line);


        if (isBullet) {
            const cleanedBullet = line.replace(BULLET_REGEX, "").trim();
            if (cleanedBullet) {
                if (current) {
                    current.description.push(cleanedBullet);
                }
            }
            continue;
        }

        const dates = extractDates(line);
        const hasRoleKeyword = ROLE_REGEX.test(line);
        const isExplicitHeading = (line.includes("—") || line.includes(" - ") || line.includes(" | ")) && (dates || hasRoleKeyword);

        if (isExplicitHeading || (dates && hasRoleKeyword)) {
            const lineWithoutDates = (dates ? line.replace(dates, "") : line).replace(/^[|,\s—–-]+|[|,\s—–-]+$/g, "").trim();
            const parts = lineWithoutDates.split(/(?:\s+[—–-]\s+|\s*\|\s*)/).filter(Boolean);

            let role: string | null = null;
            let company: string | null = null;

            if (hasRoleKeyword && !ROLE_REGEX.test(parts[0])) {
                if (hasRoleKeyword && !/\b(?:engineer|developer|scientist|manager|analyst|designer|intern|lead|consultant|architect|specialist|officer|assistant|member|contributor)\b/i.test(parts[0])) {
                    company = parts[0].trim();
                    role = parts.slice(1).join(" — ").trim();
                } else if (hasRoleKeyword || parts[0].length < parts[1].length) {
                    role = parts[0].trim();
                    company = parts.slice(1).join(" — ").trim();
                } else {
                    company = parts[0].trim();
                    role = parts.slice(1).join(" — ").trim();
                }
            } else {
                if (hasRoleKeyword) {
                    role = lineWithoutDates;
                    if (lines[i + 1] && !BULLET_REGEX.test(lines[i + 1]) && !extractDates(lines[i + 1])) {
                        company = lines[i + 1];
                        i++;
                    }
                } else {
                    company = lineWithoutDates;
                }
            }

            if (role || company) {
                const cleanRole = role ? clean(role.replace(/^[|,\s—–-]+|[|,\s—–-]+$/g, "")) : null;
                const cleanCompany = company ? clean(company.replace(/^[|,\s—–-]+|[|,\s—–-]+$/g, "")) : null;
                current = {
                    role: cleanRole || null,
                    company: cleanCompany || null,
                    dates,
                    description: [],
                };
                entries.push(current);
            }
        } else if (current && current.description.length > 0) {
            // Append multi-line wrap to previous description bullet
            const lastIndex = current.description.length - 1;
            current.description[lastIndex] = `${current.description[lastIndex]} ${clean(line)}`;
        }
    }

    return entries.slice(0, 10);
}

export function parseResumeText(text: string): ResumeResult {
    const lines = linesOf(text);
    const normalized = lines.join("\n");
    const email = extractEmail(normalized);
    const phone = extractPhone(normalized);
    const sections = sectioned(lines);
    const linkedin = normalizeUrl(normalized, "linkedin");
    const github = normalizeUrl(normalized, "github");

    return {
        name: extractName(lines, email),
        email,
        phone,
        skills: extractSkills(normalized, sections.skills ?? []),
        education: extractEducation(sections.education ?? lines),
        experience: extractExperience(sections.experience ?? lines),
        projects: extractProjects(sections.projects ?? [], extractSkills),
        linkedin,
        github,
    };
}

export function validateResult(result: ResumeResult) {
    return {
        result,
        warnings: [
            ...(result.name ? [] : ["Full name was not confidently detected."]),
            ...(result.email ? [] : ["Email address was not detected."]),
            ...(result.phone ? [] : ["Phone number was not detected."]),
            ...(result.skills.length ? [] : ["No supported skills were detected from the configured taxonomy."]),
            ...(result.education.length ? [] : ["No education entries were detected."]),
            ...(result.experience.length ? [] : ["No work experience entries were detected."]),
        ],
    };
}
