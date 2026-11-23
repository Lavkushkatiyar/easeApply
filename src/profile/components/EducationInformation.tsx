
import { Input } from "../../components/input";

interface EducationInformationProps {
    education: {
        institution: string;
        degree: string;
        startDate: string;
        endDate: string;
        fieldOfStudy: string;
    };
    onFieldChange: (
        field: "institution" | "degree" | "startDate" | "endDate" | "fieldOfStudy",
        value: string
    ) => void;
}

export const EducationInformation = ({
    education,
    onFieldChange,
}: EducationInformationProps) => {
    return (
        <section className="space-y-4">
            <div>
                <h2 className="text-lg font-semibold text-[#252923]">
                    Education
                </h2>
                <p className="mt-1 text-sm text-[#777C74]">
                    Add your most recent educational qualification.
                </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                    <Input
                        id="institution"
                        label="Institution"
                        value={education.institution}
                        placeholder="University or college name"
                        onChange={(event) =>
                            onFieldChange("institution", event.target.value)
                        }
                    />
                </div>

                <Input
                    id="degree"
                    label="Degree"
                    value={education.degree}
                    placeholder="e.g. BCA, B.Tech, Diploma"
                    onChange={(event) =>
                        onFieldChange("degree", event.target.value)
                    }
                />


                <Input
                    id="startDate"
                    label="Start date"
                    type="date"
                    value={education.startDate}
                    onChange={(event) =>
                        onFieldChange("startDate", event.target.value)
                    }
                />

                <Input
                    id="endDate"
                    label="End date"
                    type="date"
                    value={education.endDate}
                    onChange={(event) =>
                        onFieldChange("endDate", event.target.value)
                    }
                />
            </div>
            <Input
                id="fieldOfStudy"
                label="field of study"
                value={education.fieldOfStudy}
                placeholder="e.g. BCA, B.Tech, Diploma"
                onChange={(event) =>
                    onFieldChange("fieldOfStudy", event.target.value)
                }
            />
        </section>
    );
}
