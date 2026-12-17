import { useState } from "react";
import { Input } from "../../components/Input";
import { canonicalSkill, skillKey, suggestSkills } from "../skills";

const popularSkills = [
  "Python",
  "JavaScript",
  "TypeScript",
  "React",
  "SQL",
  "Java",
  "Amazon Web Services",
  "Docker",
  "Git",
  "Excel",
  "Communication",
  "Project Management",
];

interface SkillsInformationProps {
  skills: Set<string>;
  onSkillsChange: (skills: Set<string>) => void;
}

export function SkillsInformation({
  skills,
  onSkillsChange,
}: SkillsInformationProps) {
  const [newSkill, setNewSkill] = useState("");

  const suggestions = suggestSkills(newSkill, skills);
  const popular = popularSkills.filter(skill =>
    ![...skills].some(selected => skillKey(selected) === skillKey(skill)),
  );

  function addSkill(value: string) {
    const skill = canonicalSkill(value);
    if (!skill) return;

    if (![...skills].some(existing => skillKey(existing) === skillKey(skill))) {
      onSkillsChange(new Set([...skills, skill]));
    }
    setNewSkill("");
  }

  function removeSkill(skillToRemove: string) {
    const updatedSkills = new Set(skills);
    updatedSkills.delete(skillToRemove);

    onSkillsChange(updatedSkills);
  }

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-[#252923]">Skills</h2>
        <p className="mt-1 text-sm text-[#777C74]">
          Select a popular skill or search for another one.
        </p>
      </div>

      <div className="flex items-end gap-3">
        <div className="flex-1">
          <Input
            id="newSkill"
            label="Add a skill"
            value={newSkill}
            placeholder="e.g. Python, React, PostgreSQL"
            onChange={(event) => setNewSkill(event.target.value)}
            onKeyDown={event => {
              if (event.key === "Enter" && !event.nativeEvent.isComposing) {
                event.preventDefault();
                addSkill(newSkill);
              }
            }}
          />
        </div>

        <button
          type="button"
          onClick={() => addSkill(newSkill)}
          className="rounded-lg bg-[#286747] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#205438]"
        >
          Add
        </button>
      </div>

      {!newSkill.trim() && popular.length > 0 && (
        <div>
          <p className="mb-2 text-sm font-medium text-[#252923]">Popular skills</p>
          <ul aria-label="Popular skills" className="flex flex-wrap gap-2">
            {popular.map(skill => (
              <li key={skill}>
                <button
                  type="button"
                  onClick={() => addSkill(skill)}
                  className="profile-skill-suggestion"
                >
                  + {skill}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {newSkill.trim() && suggestions.length > 0 && (
        <ul aria-label="Skill suggestions" className="flex flex-wrap gap-2">
          {suggestions.map(skill => (
            <li key={skill}>
              <button
                type="button"
                onClick={() => addSkill(skill)}
                className="rounded-full border border-[#E8E6DE] px-3 py-1.5 text-sm text-[#286747] hover:bg-[#F2F0E8]"
              >
                {skill}
              </button>
            </li>
          ))}
        </ul>
      )}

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
