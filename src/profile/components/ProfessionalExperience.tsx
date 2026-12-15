import { useId } from "react";
import { Input } from "../../components/Input";
import type { ExperienceEntry } from "../profile.types";

const fields = [
  { key: "company", label: "Company" },
  { key: "jobTitle", label: "Job title" },
  { key: "startDate", label: "Start date", type: "date" },
  { key: "endDate", label: "End date", type: "date" },
] as const;

interface ProfessionalExperienceProps {
  experience: ExperienceEntry;
  onChange: (experience: ExperienceEntry) => void;
}

export function ProfessionalExperience({ experience, onChange }: ProfessionalExperienceProps) {
  const id = useId();

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      {fields.filter(({ key }) => key !== "endDate" || !experience.current).map(({ key, label, ...input }) => (
        <Input
          key={key}
          id={`${id}-${key}`}
          label={label}
          {...input}
          value={experience[key]}
          onChange={event => onChange({ ...experience, [key]: event.target.value })}
        />
      ))}
      <label className="flex items-center gap-2 text-sm text-[#252923] sm:col-span-2">
        <input
          type="checkbox"
          checked={experience.current}
          onChange={event => onChange({ ...experience, current: event.target.checked })}
        />
        I currently work here
      </label>
      <div className="sm:col-span-2">
        <label htmlFor={`${id}-responsibilities`} className="mb-1.5 block text-sm font-medium text-[#252923]">
          Responsibilities
        </label>
        <textarea
          id={`${id}-responsibilities`}
          value={experience.responsibilities.join("\n")}
          onChange={event => onChange({ ...experience, responsibilities: event.target.value.split("\n") })}
          rows={4}
          className="w-full rounded-lg border border-[#E8E6DE] bg-white px-3 py-2.5 text-sm text-[#252923] outline-none focus:border-[#286747] focus:ring-2 focus:ring-[#286747]/10"
        />
      </div>
    </div>
  );
}
