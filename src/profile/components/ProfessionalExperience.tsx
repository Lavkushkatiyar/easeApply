
import { Input } from "../../components/Input";

interface ProfessionalExperienceProps {
    experience: {
        company: string;
        jobTitle: string;
        startDate: string;
        endDate: string;
        responsibilities: string[];
    };
    onFieldChange: (
        field: "company" | "jobTitle"  | "startDate" | "endDate" | "responsibilities",
        value: string |  string[] 
    ) => void;
}

export function ProfessionalExperience({
    experience,
    onFieldChange
}: ProfessionalExperienceProps) {
    return (
        <section className="space-y-4">
            <div>
                <h2 className="text-lg font-semibold text-[#252923]">
                    Professional Experience
                </h2>
                <p className="mt-1 text-sm text-[#777C74]">
                    Add your professional work experience.
                </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Input
                    id="company"
                    label="Company"
                    value={experience.company}
                    placeholder="Company name"
                    onChange={(event) =>
                        onFieldChange("company", event.target.value)
                    }
                />

                <Input
                    id="jobTitle"
                    label="Job title"
                    value={experience.jobTitle}
                    placeholder="e.g. Software Engineer"
                    onChange={(event) =>
                        onFieldChange("jobTitle", event.target.value)
                    }
                />

                <Input
                    id="startDate"
                    label="start date"
                    type="date"
                    value={experience.startDate}
                    placeholder="e.g. 20/01/2020"
                    onChange={(event) =>
                        onFieldChange(
                            "startDate",
                            event.target.value
                        )
                    }
                />
                <Input
                    id="endDate"
                    label="end date"
                    type="date"
                    value={experience.endDate}
                    placeholder="e.g. 20/01/2020"
                    onChange={(event) =>
                        onFieldChange(
                            "startDate",
                            event.target.value
                        )
                    }
                />
                <div className="sm:col-span-2">
                    <label
                        htmlFor="responsibilities"
                        className="mb-1.5 block text-sm font-medium text-[#252923]"
                    >
                        Responsibilities
                    </label>

                    <textarea
                        id="responsibilities"
                        value={experience.responsibilities.join("\n")}
                        onChange={(event) =>
                            onFieldChange(
                                "responsibilities",
                                event.target.value.split("\n")
                            )
                        }
                        placeholder="Describe your responsibilities, one per line..."
                        rows={4}
                        className="w-full rounded-lg border border-[#E8E6DE] bg-white px-3 py-2.5 text-sm text-[#252923] outline-none focus:border-[#286747] focus:ring-2 focus:ring-[#286747]/10"
                    />
                </div>
            </div>
        </section>
    );
}
