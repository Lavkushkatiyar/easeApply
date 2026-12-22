export interface ResumeProject {
    title: string;
    description: string;
    technologies: string[];
}

const bulletPrefix = /^(?:[•▪●*◦⁃-]|\d+[.)])\s+/u;
const stackPrefix = /^(?:tech(?:nology|nologies)?(?:\s+stack)?|stack|tools|built with)\s*:\s*/i;
const actionPrefix = /^(?:built|created|developed|designed|implemented|wrote|used|integrated|deployed|added|improved|tested|worked|managed)\b/i;
const linkLabel = /^(?:source(?: code)?|github|gitlab|repo(?:sitory)?|live(?: demo)?|demo|website)(?:\s*[:—–-])?$/i;
const removeLinks = (text: string) => text.replace(/https?:\/\/[^\s|]+/gi, "").trim();

export function extractProjects(
    lines: string[],
    extractSkills: (description: string, stackLines: string[]) => string[],
): ResumeProject[] {
    const projects: ResumeProject[] = [];
    let project: { title: string; description: string[]; stack: string[] } | undefined;

    const finishProject = () => {
        if (!project) return;
        const description = project.description.join("\n");
        projects.push({
            title: project.title,
            description,
            technologies: extractSkills(description, project.stack),
        });
    };

    for (const [index, line] of lines.entries()) {
        const text = removeLinks(line.replace(bulletPrefix, ""));
        if (!text || linkLabel.test(text)) continue;
        if (stackPrefix.test(text)) {
            if (project) project.stack.push(text.replace(stackPrefix, ""));
            continue;
        }

        const [title, ...metadata] = text.split(/\s*\|\s*/);
        const nextLine = lines[index + 1] ?? "";
        const nextIsDetail = bulletPrefix.test(nextLine) || stackPrefix.test(nextLine) || actionPrefix.test(nextLine);
        const isTitle = title.length > 0 && title.length <= 100 && !/[.!?]$/.test(title) && !actionPrefix.test(title);
        if (isTitle && (metadata.length > 0 || (!bulletPrefix.test(line) && (!project || nextIsDetail)))) {
            finishProject();
            const stack = metadata.map(value => value.replace(stackPrefix, "").trim())
                .filter(value => value && !linkLabel.test(value));
            project = { title, description: [], stack };
        } else if (project) {
            project.description.push(text);
        }
    }
    finishProject();
    return projects;
}
