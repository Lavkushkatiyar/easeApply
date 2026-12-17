import { importResume } from "../profile/importResume";
import type { ResumeResult } from "../parser/resume-parser";
import { useCallback, useEffect, useState } from "react";
import { createEmptyProfile, type UserProfile } from "../profile/profile.types";
import {
  getProfile,
  saveProfile as persistProfile,
} from "../storage/profile-storage";

export const useProfile = () => {
  const [profile, setProfile] = useState<UserProfile>(createEmptyProfile);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState("");

  const [hasSavedProfile, setHasSavedProfile] = useState(false);

  const fillFromResume = useCallback((result: ResumeResult) => {
    setProfile(previous => importResume(previous, result));
    setSuccessMessage("");
  }, []);

  useEffect(() => {
    let active = true;
    const loadProfile = async (): Promise<void> => {
      try {
        const savedProfile = await getProfile();

        if (active && savedProfile !== null) {
          setHasSavedProfile(true);
          setProfile(savedProfile);
        }
      } catch (error) {
        console.error("Profile loading failed:", error);
        setError("Unable to load your profile.");
      } finally {
        if (active) setIsLoading(false);
      }
    };
    void loadProfile();
    return () => { active = false; };
  }, []);

  const saveProfile = async (): Promise<void> => {
    setIsSaving(true);
    setError(null);
    setSuccessMessage("");

    try {
      await persistProfile(profile);
      setSuccessMessage("Profile saved successfully.");
    } catch (error) {
      console.error("Profile saving failed:", error);
      setError("Unable to save your profile.");
    } finally {
      setIsSaving(false);
    }
  };

  function updateProfileField<K extends keyof UserProfile>(
    field: K,
    value: UserProfile[K],
  ): void {
    setSuccessMessage("");
    setProfile((previousProfile) => ({
      ...previousProfile,
      [field]: value,
    }));
  }

  function updateLinksField<K extends keyof UserProfile["links"]>(
    field: K,
    value: UserProfile["links"][K],
  ): void {
    setSuccessMessage("");
    setProfile((previousProfile) => ({
      ...previousProfile,
      links: {
        ...previousProfile.links,
        [field]: value,
      },
    }));
  }

  return {
    profile,
    hasSavedProfile,
    fillFromResume,
    isLoading,
    isSaving,
    error,
    successMessage,
    saveProfile,
    updateProfileField,
    updateLinksField,
  };
};
