
import type { UserProfile } from "../profile/profile.types";

const PROFILE_STORAGE_KEY = "userProfile";

export const saveProfile = async (
    profile: UserProfile
): Promise<void> => {
    await chrome.storage.local.set({
        [PROFILE_STORAGE_KEY]: profile
    });
};

export const getProfile = async (): Promise<UserProfile | null> => {
    const result = await chrome.storage.local.get(PROFILE_STORAGE_KEY);

    const profile = result[PROFILE_STORAGE_KEY] as UserProfile | undefined;

    return profile ?? null;
};

export const deleteProfile = async (): Promise<void> => {
    await chrome.storage.local.remove(PROFILE_STORAGE_KEY);
};
