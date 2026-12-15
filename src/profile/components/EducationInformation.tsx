import { useId } from "react";
import { Input } from "../../components/Input";
import type { EducationEntry } from "../profile.types";

const fields = [
  { key: "institution", label: "Institution" },
  { key: "degree", label: "Degree" },
  { key: "fieldOfStudy", label: "Field of study" },
  { key: "startDate", label: "Start date", type: "date" },
  { key: "endDate", label: "End date", type: "date" },
] as const;

interface EducationInformationProps {
  education: EducationEntry;
  onChange: (education: EducationEntry) => void;
}

export function EducationInformation({ education, onChange }: EducationInformationProps) {
  const id = useId();

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      {fields.map(({ key, label, ...input }) => (
        <Input
          key={key}
          id={`${id}-${key}`}
          label={label}
          {...input}
          value={education[key]}
          onChange={event => onChange({ ...education, [key]: event.target.value })}
        />
      ))}
    </div>
  );
}
