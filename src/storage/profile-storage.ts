import {
  createEmptyProfile,
  createEducationEntry,
  createExperienceEntry,
  type EducationEntry,
  type ExperienceEntry,
  type UserProfile,
} from "../profile/profile.types";
import { sortByLatest } from "../utils/sortByLatest";

const PROFILE_STORAGE_KEY = "userProfile";

type StoredExperience = Omit<ExperienceEntry, "current"> & { current?: boolean };
type StoredEducation = Partial<EducationEntry> & { courseDuration?: string };

interface StoredProfile extends Partial<Omit<UserProfile, "skills" | "education" | "experience">> {
  skills?: string[];
  education?: StoredEducation | StoredEducation[];
  experience?: StoredExperience | StoredExperience[];
}
export async function saveProfile(profile: UserProfile): Promise<void> {
  const skills = Array.from(profile.skills);
  const orderedProfile = {
    ...profile,
    education: sortByLatest(profile.education),
    experience: sortByLatest(profile.experience),
    skills: skills,
  };
  if (!globalThis.chrome?.storage?.local) {
    localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(orderedProfile));
    return;
  }
  await chrome.storage.local.set({
    [PROFILE_STORAGE_KEY]: orderedProfile,
  });
}

export async function getProfile(): Promise<UserProfile | null> {
  const storedProfile: StoredProfile | undefined = globalThis.chrome?.storage?.local
    ? (await chrome.storage.local.get(PROFILE_STORAGE_KEY))[PROFILE_STORAGE_KEY] as StoredProfile | undefined
    : JSON.parse(localStorage.getItem(PROFILE_STORAGE_KEY) ?? "null");

  if (!storedProfile) {
    return null;
  }

  const { education, experience } = storedProfile;
  const educationEntries = Array.isArray(education) ? education : education ? [education] : [];
  const experienceEntries = Array.isArray(experience) ? experience : experience ? [experience] : [];

  return {
    ...createEmptyProfile(),
    ...storedProfile,
    links: { ...createEmptyProfile().links, ...storedProfile.links },
    education: educationEntries.map(entry => {
      const { courseDuration: legacyDurationMonths, ...savedEntry } = entry;
      const legacyMonths = Number(legacyDurationMonths);
      const courseDurationYears = entry.courseDurationYears ??
        (Number.isFinite(legacyMonths) && legacyMonths > 0
          ? String(Math.round((legacyMonths / 12) * 100) / 100)
          : "");

      return {
        ...createEducationEntry(),
        ...savedEntry,
        courseDurationYears,
      };
    }),
    experience: experienceEntries.map(entry => ({ ...createExperienceEntry(), ...entry })),
    skills: new Set(storedProfile.skills),
  };
}

export const deleteProfile = async (): Promise<void> => {
  if (!globalThis.chrome?.storage?.local) return localStorage.removeItem(PROFILE_STORAGE_KEY);
  await chrome.storage.local.remove(PROFILE_STORAGE_KEY);
};
