import { clean, extractDates } from "./resume-text";

export type EducationItem = {
    degree: string | null;
    institution: string | null;
    field: string | null;
    dates: string | null;
};

const DEGREE_REGEX = /\b(?:B\.?Tech|B\.?E\.?|B\.?S\.?|B\.?Sc|B\.?A\.?|B\.?Com|BCA(?:\s*\(Honou?rs?\))?|M\.?Tech|M\.?E\.?|M\.?S\.?|M\.?Sc|M\.?A\.?|M\.?Com|MCA|MBA|Ph\.?D\.?|Bachelor(?:'s)?(?:\s+of\s+[A-Za-z\s]+)?|Master(?:'s)?(?:\s+of\s+[A-Za-z\s]+)?|Doctor(?:ate)?|Diploma)\b/i;
const INSTITUTION_REGEX = /\b(?:University|College|Institute|School|Academy|Polytechnic|IIT|NIT|BITS|Campus)\b/i;

export function extractEducation(lines: string[]) {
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
