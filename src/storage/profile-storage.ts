import {
  createEmptyProfile,
  createExperienceEntry,
  type EducationEntry,
  type ExperienceEntry,
  type UserProfile,
} from "../profile/profile.types";
import { sortByLatest } from "../utils/sort_by_latest";

const PROFILE_STORAGE_KEY = "userProfile";

type StoredExperience = Omit<ExperienceEntry, "current"> & { current?: boolean };

interface StoredProfile extends Partial<Omit<UserProfile, "skills" | "education" | "experience">> {
  skills?: string[];
  education?: EducationEntry | EducationEntry[];
  experience?: StoredExperience | StoredExperience[];
}
export async function saveProfile(profile: UserProfile): Promise<void> {
  const profileToSave = {
    ...profile,
    skills: Array.from(profile.skills),
  };
  const orderedProfile = {
    ...profile,
    education: sortByLatest(profile.education),
    experience: sortByLatest(profile.experience),
  };
  await chrome.storage.local.set({
    [PROFILE_STORAGE_KEY]: profileToSave,
  });
}

export async function getProfile(): Promise<UserProfile | null> {
  const result = await chrome.storage.local.get(PROFILE_STORAGE_KEY);

  const storedProfile = result[PROFILE_STORAGE_KEY] as
    StoredProfile | undefined;

  if (!storedProfile) {
    return null;
  }

  const { education, experience } = storedProfile;
  const educationEntries = Array.isArray(education) ? education : education ? [education] : [];
  const experienceEntries = Array.isArray(experience) ? experience : experience ? [experience] : [];

  return {
    ...createEmptyProfile(),
    ...storedProfile,
    education: educationEntries,
    experience: experienceEntries.map(entry => ({ ...createExperienceEntry(), ...entry })),
    skills: new Set(storedProfile.skills),
  };
}

export const deleteProfile = async (): Promise<void> => {
  await chrome.storage.local.remove(PROFILE_STORAGE_KEY);
};
