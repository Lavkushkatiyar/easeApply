
    import { useProfile } from "../hooks/useProfile";
    import { PersonalInformation } from "./components/PersonalInformation";
    import { EducationInformation } from "./components/EducationInformation";
    import { ProfessionalExperience } from "./components/ProfessionalExperience";
    import { SkillsInformation } from "./components/SkillsInformation";
    import { SocialLinks } from "./components/SocialLinks";

    export const Profile = () => {
        const {
            profile,
            isLoading,
            isSaving,
            error,
            successMessage,
            saveProfile,
            updateProfileField,
            updateEducationField,
            updateExperienceField,
            updateLinksField,
            updateSkillsField
        } = useProfile();

        const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
            event.preventDefault();
            void saveProfile();
        }

        if (isLoading) {
            return (
                <main className="min-h-screen bg-[#FAF9F6] p-8">
                    <p className="text-sm text-[#777C74]">
                        Loading profile...
                    </p>
                </main>
            );
        }

        return (
            <main className="min-h-screen bg-[#FAF9F6] px-6 py-10">
                <div className="mx-auto max-w-3xl space-y-8">
                    <header>
                        <h1 className="text-2xl font-semibold text-[#252923]">
                            Your Profile
                        </h1>
                        <p className="mt-2 text-sm text-[#777C74]">
                            Manage your information for job applications.
                        </p>
                    </header>

                    <form
                        onSubmit={handleSubmit}
                        className="space-y-8 rounded-xl border border-[#E8E6DE] bg-white p-6"
                    >
                        <PersonalInformation
                            profile={profile}
                            onFieldChange={(field, value) =>
                                updateProfileField(field, value)
                            }
                        />
                        <EducationInformation
                            education={profile.education}
                            onFieldChange={(field, value) =>
                                updateEducationField(field, value)
                            }
                        />
                        <ProfessionalExperience
                            experience={profile.experience}
                            onFieldChange={(field, value) =>
                                updateExperienceField(field, value)
                            }
                        />
                        <SkillsInformation
                            skills={profile.skills}
                            onSkillsChange={(skills) => {
                                updateSkillsField([...skills]);
                            }}
                        />
                        <SocialLinks
                            links={profile.links}
                            onFieldChange={(field, value) =>
                                updateLinksField(field, value)
                            }
                        />  

                        {error && (
                            <p className="text-sm text-red-600">
                                {error}
                            </p>
                        )}

                        {successMessage && (
                            <p className="text-sm text-[#286747]">
                                {successMessage}
                            </p>
                        )}

                        <div className="flex justify-end border-t border-[#E8E6DE] pt-5">
                            <button
                                type="submit"
                                disabled={isSaving}
                                className="rounded-lg bg-[#286747] px-5 py-2.5 text-sm font-medium text-white transition hover:bg-[#205438] disabled:cursor-not-allowed disabled:opacity-60"
                            >
                                {isSaving ? "Saving..." : "Save profile"}
                            </button>
                        </div>
                    </form>
                </div>
            </main>
        );
    }
