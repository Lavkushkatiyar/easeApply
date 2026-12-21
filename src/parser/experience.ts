import { clean, extractDates } from "./resume-text";

export type ExperienceItem = {
    company: string | null;
    role: string | null;
    dates: string | null;
    description: string[];
};

const ROLE_REGEX =
    /\b(?:engineer|developer|scientist|manager|analyst|designer|intern|lead|consultant|architect|specialist|officer|assistant|member|contributor|trainee|associate)\b/i;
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

export function extractExperience(rawLines: string[]) {
    const lines = normalizeExperienceLines(rawLines);
    const entries: ExperienceItem[] = [];
    let current: ExperienceItem | null = null;

    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const isBullet = BULLET_REGEX.test(line);

        if (isBullet) {
            const cleanedBullet = line.replace(BULLET_REGEX, "").trim();
            if (cleanedBullet && current) current.description.push(cleanedBullet);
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
                company = parts[0].trim();
                role = parts.slice(1).join(" — ").trim();
            } else if (hasRoleKeyword) {
                role = lineWithoutDates;
                const next = lines[i + 1];
                if (next && !BULLET_REGEX.test(next) && !extractDates(next)) {
                    company = next;
                    i++;
                }
            } else {
                company = lineWithoutDates;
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
