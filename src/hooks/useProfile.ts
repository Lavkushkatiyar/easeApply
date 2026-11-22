import { useEffect, useState } from "react";
import type { UserProfile } from "../profile/profile.types";
import { getProfile, deleteProfile, saveProfile as persistProfile } from "../storage/profile-storage";

function createEmptyProfile(): UserProfile {
    return {
        firstName: "",
        lastName: "",
        email: "",
        phone: "",

        education: {
            institution: "",
            degree: "",
            startDate: "",
            endDate: "",
            fieldOfStudy: "",

        },

        experience: {
            company: "",
            jobTitle: "",
            startDate: "",
            endDate: "",
            responsibilities: [""],
        },

        skills: [],

        links: {
            linkedin: "",
            github: "",
            portfolio: ""
        }
    };
}

export const useProfile = () => {

    const [profile, setProfile] = useState<UserProfile>(createEmptyProfile);
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [successMessage, setSuccessMessage] = useState("");

    useEffect(() => {
        const loadProfile = async (): Promise<void> => {

            try {
                const savedProfile = await getProfile();

                if (savedProfile !== null) {
                    setProfile(savedProfile)
                }
            }
            catch (error) {
                console.error("Profile loading failed:", error);
                setError("Unable to load your profile.");
            } finally {
                setIsLoading(false);
            }


        }
        void loadProfile()

    }, [])

    const saveProfile = async (): Promise<void> =>{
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
    }
 return {
        profile,
        setProfile,
        isLoading,
        isSaving,
        error,
        successMessage,
        saveProfile
    };


}