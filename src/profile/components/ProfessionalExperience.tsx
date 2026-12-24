import { useId } from "react";
import { Input } from "../../components/Input";
import type { ExperienceEntry } from "../profile.types";
import { nextDate, previousDate, profileDateProps } from "../../utils/date";

const companySuggestions = [
  "Google",
  "Microsoft",
  "Amazon",
  "Apple",
  "Meta",
  "Netflix",
  "Adobe",
  "Salesforce",
];

const jobTitleSuggestions = [
  "Software Engineer",
  "Frontend Developer",
  "Backend Developer",
  "Full Stack Developer",
  "Data Analyst",
  "Product Manager",
  "UX Designer",
  "DevOps Engineer",
  "QA Engineer",
];

interface ProfessionalExperienceProps {
  experience: ExperienceEntry;
  onChange: (experience: ExperienceEntry) => void;
}

export function ProfessionalExperience({ experience, onChange }: ProfessionalExperienceProps) {
  const id = useId();
  const endDateMin = nextDate(experience.startDate);
  const startDateMax = previousDate(experience.endDate);

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <Input
        id={`${id}-company`}
        label="Company"
        list={`${id}-companies`}
        value={experience.company}
        onChange={event => onChange({ ...experience, company: event.target.value })}
      />
      <datalist id={`${id}-companies`}>
        {companySuggestions.map(company => <option key={company} value={company} />)}
      </datalist>
      <Input
        id={`${id}-jobTitle`}
        label="Job title"
        list={`${id}-job-titles`}
        value={experience.jobTitle}
        onChange={event => onChange({ ...experience, jobTitle: event.target.value })}
      />
      <datalist id={`${id}-job-titles`}>
        {jobTitleSuggestions.map(title => <option key={title} value={title} />)}
      </datalist>
      <Input
        id={`${id}-location`}
        label="Location"
        value={experience.location}
        onChange={event => onChange({ ...experience, location: event.target.value })}
      />
      <Input
        id={`${id}-startDate`}
        label="Start date"
        {...profileDateProps(experience.startDate, { max: startDateMax })}
        required={Boolean(experience.endDate)}
        value={experience.startDate}
        onChange={event => onChange({ ...experience, startDate: event.target.value })}
      />
      {!experience.current && (
        <Input
          id={`${id}-endDate`}
          label="End date (optional if current)"
          {...profileDateProps(experience.endDate, { min: endDateMin })}
          value={experience.endDate}
          onChange={event => onChange({ ...experience, endDate: event.target.value })}
        />
      )}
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
