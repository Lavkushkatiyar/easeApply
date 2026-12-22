import { useId } from "react";
import { Input } from "../../components/Input";
import type { ProjectEntry } from "../profile.types";
import { profileDateProps } from "../../utils/date";

interface ProjectInformationProps {
  project: ProjectEntry;
  onChange: (project: ProjectEntry) => void;
}

export function ProjectInformation({ project, onChange }: ProjectInformationProps) {
  const id = useId();

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <Input id={`${id}-title`} label="Project title" value={project.title}
        onChange={event => onChange({ ...project, title: event.target.value })} />
      <Input id={`${id}-technologies`} label="Technologies (comma-separated)" value={project.technologies.join(",")}
        onChange={event => onChange({ ...project, technologies: event.target.value.split(",") })} />
      <Input id={`${id}-startDate`} label="Start date" value={project.startDate}
        {...profileDateProps(project.startDate, { max: project.endDate || undefined })}
        onChange={event => onChange({ ...project, startDate: event.target.value })} />
      <Input id={`${id}-endDate`} label="End date" value={project.endDate}
        {...profileDateProps(project.endDate, { min: project.startDate || undefined })}
        onChange={event => onChange({ ...project, endDate: event.target.value })} />
      <div className="sm:col-span-2">
        <label htmlFor={`${id}-description`} className="mb-1.5 block text-sm font-medium text-[#252923]">
          What you built
        </label>
        <textarea id={`${id}-description`} rows={4} value={project.description}
          onChange={event => onChange({ ...project, description: event.target.value })}
          className="w-full rounded-lg border border-[#E8E6DE] bg-white px-3 py-2.5 text-sm text-[#252923] outline-none focus:border-[#286747] focus:ring-2 focus:ring-[#286747]/10" />
      </div>
    </div>
  );
}
