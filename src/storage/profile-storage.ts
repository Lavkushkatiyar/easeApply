
import type { UserProfile } from "../profile/profile.types";

const PROFILE_STORAGE_KEY = "userProfile";

interface StoredProfile extends Omit<UserProfile, "skills"> {
    skills?: string[];
}
export async function saveProfile(
    profile: UserProfile
): Promise<void> {
    const profileToSave = {
        ...profile,
        skills: Array.from(profile.skills)
    };

    await chrome.storage.local.set({
        [PROFILE_STORAGE_KEY]: profileToSave
    });
}

export async function getProfile(): Promise<UserProfile | null> {
    const result = await chrome.storage.local.get(PROFILE_STORAGE_KEY);

    const storedProfile = result[PROFILE_STORAGE_KEY] as StoredProfile | undefined;

    if (!storedProfile) {
        return null;
    }

    return {
        ...storedProfile,
        skills: new Set(storedProfile.skills)
    };
}

export const deleteProfile = async (): Promise<void> => {
    await chrome.storage.local.remove(PROFILE_STORAGE_KEY);
};
