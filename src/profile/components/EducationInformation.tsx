import { useId } from "react";
import { Input } from "../../components/Input";
import type { EducationEntry } from "../profile.types";
import { nextDate, previousDate, profileDateProps } from "../../utils/date";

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

const degreeNameOptions = [
  "B.A.",
  "B.Arch.",
  "B.Com.",
  "B.Des.",
  "B.Ed.",
  "B.Pharm.",
  "B.Sc.",
  "B.Tech.",
  "BBA",
  "BCA",
  "BDS",
  "B.E.",
  "LL.B.",
  "M.A.",
  "M.Arch.",
  "M.Com.",
  "M.Des.",
  "M.Ed.",
  "M.Pharm.",
  "M.Sc.",
  "M.Tech.",
  "MBA",
  "MBBS",
  "MCA",
  "M.E.",
  "M.D.",
  "LL.M.",
  "Ph.D.",
  "Diploma",
  "Other",
];

interface EducationInformationProps {
  education: EducationEntry;
  onChange: (education: EducationEntry) => void;
}

export function EducationInformation({ education, onChange }: EducationInformationProps) {
  const id = useId();
  const degreeIsPreset = degreeOptions.includes(education.degree);
  const degreeNameIsPreset = degreeNameOptions.includes(education.degreeName);
  const endDateMin = nextDate(education.startDate);
  const startDateMax = previousDate(education.endDate);

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <Input
        id={`${id}-institution`}
        label="School or university"
        value={education.institution}
        onChange={event => onChange({ ...education, institution: event.target.value })}
      />
      <div>
        <label htmlFor={`${id}-degree`} className="mb-1.5 block text-sm font-medium text-[#252923]">
          Degree level
        </label>
        <select
          id={`${id}-degree`}
          className="profile-select"
          value={degreeIsPreset ? education.degree : education.degree ? "Other" : ""}
          onChange={event => onChange({
            ...education,
            degree: event.target.value === "Other" ? "Other" : event.target.value,
          })}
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
      <div>
        <label htmlFor={`${id}-degreeName`} className="mb-1.5 block text-sm font-medium text-[#252923]">
          Name of degree
        </label>
        <select
          id={`${id}-degreeName`}
          className="profile-select"
          value={degreeNameIsPreset ? education.degreeName : education.degreeName ? "Other" : ""}
          onChange={event => onChange({
            ...education,
            degreeName: event.target.value,
          })}
        >
          <option value="">Select a degree or course</option>
          {degreeNameOptions.map(degree => <option key={degree} value={degree}>{degree}</option>)}
        </select>
        {education.degreeName === "Other" && (
          <Input
            id={`${id}-custom-degreeName`}
            label="Enter degree or course name"
            value=""
            onChange={event => onChange({ ...education, degreeName: event.target.value })}
          />
        )}
        {!degreeNameIsPreset && education.degreeName !== "" && education.degreeName !== "Other" && (
          <Input
            id={`${id}-custom-degreeName`}
            label="Enter degree or course name"
            value={education.degreeName}
            onChange={event => onChange({ ...education, degreeName: event.target.value })}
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
        {...profileDateProps(education.startDate, { max: startDateMax })}
        required={Boolean(education.endDate)}
        value={education.startDate}
        onChange={event => onChange({ ...education, startDate: event.target.value })}
      />
      <Input
        id={`${id}-endDate`}
        label="End date (optional if ongoing)"
        {...profileDateProps(education.endDate, { min: endDateMin })}
        value={education.endDate}
        onChange={event => onChange({ ...education, endDate: event.target.value })}
      />
      <Input
        id={`${id}-cgpa`}
        label="GPA / CGPA (out of 10)"
        type="number"
        min="0"
        max="10"
        step="0.01"
        placeholder="e.g. 8.5"
        value={education.cgpa}
        onChange={event => onChange({ ...education, cgpa: event.target.value })}
      />
      <Input
        id={`${id}-courseDurationYears`}
        label="Course duration (years, optional)"
        type="number"
        min="0.5"
        max="20"
        step="0.5"
        placeholder="e.g. 4"
        value={education.courseDurationYears}
        onChange={event => onChange({ ...education, courseDurationYears: event.target.value })}
      />
    </div>
  );
}
