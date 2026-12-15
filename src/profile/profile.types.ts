export interface EducationEntry {
  institution: string;
  degree: string;
  startDate: string;
  endDate: string;
  fieldOfStudy: string;
}

export interface ExperienceEntry {
  company: string;
  jobTitle: string;
  startDate: string;
  endDate: string;
  responsibilities: string[];
  current: boolean;
}

export interface UserProfile {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  city: string;
  region: string;
  country: string;
  postalCode: string;
  yearsOfExperience: string;
  availableStartDate: string;
  noticePeriod: string;

  education: EducationEntry[];
  experience: ExperienceEntry[];
  skills: Set<string>;

  links: {
    linkedin: string;
    github: string;
    portfolio: string;
  };
}

export const createEducationEntry = (): EducationEntry => ({
  institution: "",
  degree: "",
  startDate: "",
  endDate: "",
  fieldOfStudy: "",
});

export const createExperienceEntry = (): ExperienceEntry => ({
  company: "",
  jobTitle: "",
  startDate: "",
  endDate: "",
  responsibilities: [],
  current: false,
});

export const createEmptyProfile = (): UserProfile => ({
  firstName: "",
  lastName: "",
  email: "",
  phone: "",
  city: "",
  region: "",
  country: "",
  postalCode: "",
  yearsOfExperience: "",
  availableStartDate: "",
  noticePeriod: "",
  education: [],
  experience: [],
  skills: new Set(),
  links: { linkedin: "", github: "", portfolio: "" },
});
