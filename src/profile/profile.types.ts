export interface EducationEntry {
  institution: string;
  degree: string;
  degreeName: string;
  startDate: string;
  endDate: string;
  fieldOfStudy: string;
  cgpa: string;
  courseDurationYears: string;
}

export interface ProjectEntry {
  title: string;
  description: string;
  technologies: string[];
  githubUrl: string;
  liveUrl: string;
  startDate: string;
  endDate: string;
}

export interface CertificationEntry {
  name: string;
  issuer: string;
  issueDate: string;
  expiryDate: string;
  credentialId: string;
  credentialUrl: string;
}

export interface ExperienceEntry {
  company: string;
  jobTitle: string;
  location: string;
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
  address: string;
  city: string;
  region: string;
  country: string;
  postalCode: string;
  yearsOfExperience: string;
  availableStartDate: string;
  noticePeriod: string;
  projects: ProjectEntry[];
  certifications: CertificationEntry[];
  education: EducationEntry[];
  experience: ExperienceEntry[];
  skills: Set<string>;

  links: {
    linkedin: string;
    github: string;
    portfolio: string;
    leetcode: string;
  };
}

export const createEducationEntry = (): EducationEntry => ({
  institution: "",
  degree: "",
  degreeName: "",
  startDate: "",
  endDate: "",
  fieldOfStudy: "",
  cgpa: "",
  courseDurationYears: "",
});

export const createExperienceEntry = (): ExperienceEntry => ({
  company: "",
  jobTitle: "",
  location: "",
  startDate: "",
  endDate: "",
  responsibilities: [],
  current: false,
});

export const createProjectEntry = (): ProjectEntry => ({
  title: "",
  description: "",
  technologies: [],
  githubUrl: "",
  liveUrl: "",
  startDate: "",
  endDate: "",
});

export const createEmptyProfile = (): UserProfile => ({
  firstName: "",
  lastName: "",
  email: "",
  phone: "",
  address: "",
  city: "",
  region: "",
  country: "",
  postalCode: "",
  yearsOfExperience: "",
  availableStartDate: "",
  noticePeriod: "",
  education: [],
  experience: [],
  projects: [],
  certifications: [],
  skills: new Set(),
  links: { linkedin: "", github: "", portfolio: "", leetcode: "" },
});
