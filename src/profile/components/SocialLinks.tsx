
import { Input } from "../../components/Input";

interface SocialLinksProps {
    links: {
        linkedin: string;
        github: string;
        portfolio: string;
    };
    onFieldChange: (
        field: "linkedin" | "github" | "portfolio",
        value: string
    ) => void;
}

export const  SocialLinks = ({
    links,
    onFieldChange
}: SocialLinksProps)=> {
    return (
        <section className="space-y-4">
            <div>
                <h2 className="text-lg font-semibold text-[#252923]">
                    Social Links
                </h2>
                <p className="mt-1 text-sm text-[#777C74]">
                    Add links to your professional profiles.
                </p>
            </div>

            <div className="space-y-4">
                <Input
                    id="linkedin"
                    label="LinkedIn"
                    type="url"
                    value={links.linkedin}
                    placeholder="https://linkedin.com/in/username"
                    onChange={(event) =>
                        onFieldChange("linkedin", event.target.value)
                    }
                />

                <Input
                    id="github"
                    label="GitHub"
                    type="url"
                    value={links.github}
                    placeholder="https://github.com/username"
                    onChange={(event) =>
                        onFieldChange("github", event.target.value)
                    }
                />

                <Input
                    id="portfolio"
                    label="Portfolio"
                    type="url"
                    value={links.portfolio}
                    placeholder="https://yourportfolio.com"
                    onChange={(event) =>
                        onFieldChange("portfolio", event.target.value)
                    }
                />
            </div>
        </section>
    );
}
