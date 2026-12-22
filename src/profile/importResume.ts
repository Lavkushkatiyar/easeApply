import { createEducationEntry, createExperienceEntry, createProjectEntry, type UserProfile } from "./profile.types";
import type { ResumeResult } from "../parser/resume-parser";

const months = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

// Preserve year-only dates so a missing month cannot become January.
function formDate(value = "") {
  const match = /^(?:([a-z]+)\s+)?(\d{4})$/i.exec(value);
  if (!match) return "";
  if (!match[1]) return match[2];
  const month = months.indexOf(match[1].slice(0, 3).toLowerCase()) + 1;
  return month ? `${match[2]}-${String(month).padStart(2, "0")}-01` : "";
}

function dateRange(dates: string | null) {
  const [start, end] = (dates ?? "").split(/\s*(?:-|–|\bto\b)\s*/i);
  return { startDate: formDate(start), endDate: formDate(end) };
}

function degreeLevel(name: string) {
  if (/^b/i.test(name)) return "Bachelor's degree";
  if (/^m/i.test(name)) return "Master's degree";
  if (/^(ph|doctor)/i.test(name)) return "Doctoral degree (PhD)";
  return name;
}

export function importResume(profile: UserProfile, result: ResumeResult): UserProfile {
  const [firstName, ...surname] = result.name?.trim().split(/\s+/) ?? [];
  const projects = [...profile.projects];
  for (const { dates, ...project } of result.projects) {
    const { startDate, endDate } = dateRange(dates ?? null);
    const matchingIndex = projects.findIndex(saved => saved.title.trim().toLowerCase() === project.title.toLowerCase());
    if (matchingIndex < 0) {
      projects.push({ ...createProjectEntry(), ...project, startDate, endDate });
      continue;
    }
    const saved = projects[matchingIndex];
    projects[matchingIndex] = {
      ...saved,
      description: saved.description.trim() ? saved.description : project.description,
      technologies: saved.technologies.some(tech => tech.trim()) ? saved.technologies : project.technologies,
      startDate: saved.startDate || startDate,
      endDate: saved.endDate || endDate,
    };
  }
  return {
    ...profile,
    firstName: firstName || profile.firstName,
    lastName: surname.join(" ") || profile.lastName,
    email: result.email || profile.email,
    phone: result.phone || profile.phone,
    links: {
      ...profile.links,
      linkedin: result.linkedin || profile.links.linkedin,
      github: result.github || profile.links.github,
    },
    skills: result.skills.length ? new Set(result.skills) : profile.skills,
    projects,
    education: result.education.length ? result.education.map(item => ({
      ...createEducationEntry(),
      institution: item.institution ?? "",
      degreeName: item.degree ?? "",
      degree: degreeLevel(item.degree ?? ""),
      fieldOfStudy: item.field ?? "",
      ...dateRange(item.dates),
    })) : profile.education,
    experience: result.experience.length ? result.experience.map(item => ({
      ...createExperienceEntry(),
      company: item.company ?? "",
      jobTitle: item.role ?? "",
      responsibilities: item.description,
      current: /present|current/i.test(item.dates ?? ""),
      ...dateRange(item.dates),
    })) : profile.experience,
  };
}
