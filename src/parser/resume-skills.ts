import { clean } from "./resume-text";

const SKILL_TAXONOMY: Record<string, string[]> = {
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

export function extractSkills(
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
