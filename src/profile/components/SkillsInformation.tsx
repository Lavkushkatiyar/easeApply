
import { useState } from "react";
import { Input } from "../../components/Input";

interface SkillsInformationProps {
    skills: Set<string>;
    onSkillsChange: (skills: Set<string>) => void;
}

export function SkillsInformation({
    skills,
    onSkillsChange
}: SkillsInformationProps) {
    const [newSkill, setNewSkill] = useState("");

    function addSkill(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();

        const skill = newSkill.trim();

        if (!skill || !skills.has(skill)) {
            return;
        }

onSkillsChange(new Set([...skills, skill]));        setNewSkill("");
    }

    function removeSkill(skillToRemove: string) {
onSkillsChange(
    new Set([...skills].filter((item) => item !== skillToRemove))
);
    }

    return (
        <section className="space-y-4">
            <div>
                <h2 className="text-lg font-semibold text-[#252923]">
                    Skills
                </h2>
                <p className="mt-1 text-sm text-[#777C74]">
                    Add your technical and professional skills.
                </p>
            </div>

            <form onSubmit={addSkill} className="flex items-end gap-3">
                <div className="flex-1">
                    <Input
                        id="newSkill"
                        label="Add a skill"
                        value={newSkill}
                        placeholder="e.g. Python, React, PostgreSQL"
                        onChange={(event) =>
                            setNewSkill(event.target.value)
                        }
                    />
                </div>

                <button
                    type="submit"
                    className="rounded-lg bg-[#286747] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#205438]"
                >
                    Add
                </button>
            </form>

            <div className="flex flex-wrap gap-2">
                {[...skills].map((skill) => (
                    <span
                        key={skill}
                        className="flex items-center gap-2 rounded-full bg-[#F2F0E8] px-3 py-1.5 text-sm text-[#252923]"
                    >
                        {skill}

                        <button
                            type="button"
                            onClick={() => removeSkill(skill)}
                            aria-label={`Remove ${skill}`}
                            className="text-[#777C74] hover:text-red-600"
                        >
                            ×
                        </button>
                    </span>
                ))}
            </div>
        </section>
    );
}
