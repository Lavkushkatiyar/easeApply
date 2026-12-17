import { useId } from "react";
import { Input } from "../../components/Input";
import type { EducationEntry } from "../profile.types";
import { nextDate, previousDate } from "../../utils/date";

const degreeOptions = [
  "High school diploma",
  "Certificate",
  "Diploma",
  "Associate degree",
  "Bachelor's degree",
  "Master's degree",
  "Doctoral degree (PhD)",
  "Professional degree",
];

interface EducationInformationProps {
  education: EducationEntry;
  onChange: (education: EducationEntry) => void;
}

export function EducationInformation({ education, onChange }: EducationInformationProps) {
  const id = useId();
  const degreeIsPreset = degreeOptions.includes(education.degree);
  const endDateMin = nextDate(education.startDate);
  const startDateMax = previousDate(education.endDate);

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <Input
        id={`${id}-institution`}
        label="Institution"
        value={education.institution}
        onChange={event => onChange({ ...education, institution: event.target.value })}
      />
      <div>
        <label htmlFor={`${id}-degree`} className="mb-1.5 block text-sm font-medium text-[#252923]">
          Degree
        </label>
        <select
          id={`${id}-degree`}
          value={degreeIsPreset ? education.degree : education.degree ? "Other" : ""}
          onChange={event => onChange({
            ...education,
            degree: event.target.value === "Other" ? "Other" : event.target.value,
          })}
          className="w-full rounded-lg border border-[#E8E6DE] bg-white px-3 py-2.5 text-sm text-[#252923] outline-none focus:border-[#286747] focus:ring-2 focus:ring-[#286747]/10"
        >
          <option value="">Select a degree</option>
          {degreeOptions.map(degree => <option key={degree} value={degree}>{degree}</option>)}
          <option value="Other">Other</option>
        </select>
        {!degreeIsPreset && education.degree !== "" && (
          <Input
            id={`${id}-custom-degree`}
            label="Enter degree"
            value={education.degree === "Other" ? "" : education.degree}
            onChange={event => onChange({ ...education, degree: event.target.value })}
          />
        )}
      </div>
      <Input
        id={`${id}-fieldOfStudy`}
        label="Field of study"
        value={education.fieldOfStudy}
        onChange={event => onChange({ ...education, fieldOfStudy: event.target.value })}
      />
      <Input
        id={`${id}-startDate`}
        label="Start date"
        type="date"
        max={startDateMax}
        required={Boolean(education.endDate)}
        value={education.startDate}
        onChange={event => onChange({ ...education, startDate: event.target.value })}
      />
      <Input
        id={`${id}-endDate`}
        label="End date (optional if ongoing)"
        type="date"
        min={endDateMin}
        value={education.endDate}
        onChange={event => onChange({ ...education, endDate: event.target.value })}
      />
      <Input
        id={`${id}-cgpa`}
        label="CGPA / GPA (optional)"
        type="number"
        min="0"
        step="any"
        placeholder="e.g. 3.8 or 8.5"
        value={education.cgpa}
        onChange={event => onChange({ ...education, cgpa: event.target.value })}
      />
      <Input
        id={`${id}-courseDuration`}
        label="Course duration in months (optional)"
        type="number"
        min="1"
        step="1"
        placeholder="e.g. 48"
        value={education.courseDuration}
        onChange={event => onChange({ ...education, courseDuration: event.target.value })}
      />
    </div>
  );
}
