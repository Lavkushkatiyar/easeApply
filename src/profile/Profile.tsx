import { createEducationEntry, createExperienceEntry, createProjectEntry } from "./profile.types";
import { ProfileEntries } from "./components/ProfileEntries";
import { ApplicationInformation } from "./components/ApplicationInformation";
import { useProfile } from "../hooks/useProfile";
import { PersonalInformation } from "./components/PersonalInformation";
import { EducationInformation } from "./components/EducationInformation";
import { ProfessionalExperience } from "./components/ProfessionalExperience";
import { ProjectInformation } from "./components/ProjectInformation";
import { ResumeUpload } from "./components/ResumeUpload";
import { SkillsInformation } from "./components/SkillsInformation";
import { SocialLinks } from "./components/SocialLinks";
import { SavedFacts } from "./components/SavedFacts";
import "./profile.css";

const sections = [
  { id: "personal", title: "Personal information" },
  { id: "availability", title: "Location and availability" },
  { id: "education", title: "Education" },
  { id: "experience", title: "Professional experience" },
  { id: "projects", title: "Projects" },
  { id: "skills", title: "Skills" },
  { id: "links", title: "Social links" },
  { id: "facts", title: "Saved facts" },
];

export const Profile = () => {
  const {
    profile,
    fillFromResume,
    hasSavedProfile,
    isLoading,
    isSaving,
    error,
    successMessage,
    saveProfile,
    updateProfileField,
    updateLinksField,
  } = useProfile();

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void saveProfile();
  };

  return (
    <div className="profile-page">
      <header className="profile-header">
        <div className="profile-container profile-header-inner">
          <div className="profile-brand">
            <svg width="34" height="34" viewBox="0 0 32 32" aria-hidden="true">
              <path d="M16 3 5 27h6.5L16 16.5 20.5 27H27Z" fill="#123e2f" />
              <path d="M16 3 5 27h6.5l6.3-14.8Z" fill="#1c5b45" />
              <path d="m16 16.5-4.5 10.5h9Z" fill="#bb9455" />
              <path d="m16 16.5 4.5 10.5h4l-6.7-14.8Z" fill="#d2ad6e" />
            </svg>
            <span>ApplyEase</span>
          </div>
        </div>
      </header>

      <main className="profile-container profile-main">
        <div className="profile-intro">
          <h1>Your profile</h1>
          <p>Upload a PDF to fill your details, then review and save your profile.</p>
        </div>

        <nav className="profile-navigation" aria-label="Profile sections">
          {sections.map(({ id, title }) => <a key={id} href={`#${id}`}>{title}</a>)}
        </nav>
        <div className="profile-layout">
          <aside className="profile-sidebar" aria-label="CV and profile navigation">
            {!isLoading && <ResumeUpload onImport={fillFromResume} autoFillSaved={!hasSavedProfile} />}
          </aside>

          {isLoading ? (
            <p className="profile-card profile-muted profile-form" role="status">Loading profile…</p>
          ) : (
            <form className="profile-form" onSubmit={handleSubmit}>
              <div id="personal" className="profile-card">
                <PersonalInformation profile={profile} onFieldChange={updateProfileField} />
              </div>
              <div id="availability" className="profile-card">
                <ApplicationInformation profile={profile} onFieldChange={updateProfileField} />
              </div>
              <div id="education" className="profile-card">
                <ProfileEntries
                  title="Education"
                  entryLabel="Education"
                  entries={profile.education}
                  createEntry={createEducationEntry}
                  onChange={entries => updateProfileField("education", entries)}
                  renderEntry={(entry, onChange) => <EducationInformation education={entry} onChange={onChange} />}
                />
              </div>
              <div id="experience" className="profile-card">
                <ProfileEntries
                  title="Professional experience"
                  entryLabel="Experience"
                  entries={profile.experience}
                  createEntry={createExperienceEntry}
                  onChange={entries => updateProfileField("experience", entries)}
                  renderEntry={(entry, onChange) => <ProfessionalExperience experience={entry} onChange={onChange} />}
                />
              </div>
              <div id="projects" className="profile-card">
                <ProfileEntries
                  title="Projects"
                  entryLabel="Project"
                  entries={profile.projects}
                  createEntry={createProjectEntry}
                  onChange={entries => updateProfileField("projects", entries)}
                  renderEntry={(entry, onChange) => <ProjectInformation project={entry} onChange={onChange} />}
                />
              </div>
              <div id="skills" className="profile-card">
                <SkillsInformation
                  skills={profile.skills}
                  onSkillsChange={skills => updateProfileField("skills", skills)}
                />
              </div>
              <div id="links" className="profile-card">
                <SocialLinks links={profile.links} onFieldChange={updateLinksField} />
              </div>
              <SavedFacts />

              <div className="profile-save-bar">
                <div>
                  {error && <p className="profile-feedback profile-error" role="alert">{error}</p>}
                  <p className="profile-feedback profile-success" role="status">{successMessage}</p>
                </div>
                <button type="submit" disabled={isSaving} className="profile-action profile-action-primary">
                  {isSaving ? "Saving…" : "Save profile"}
                </button>
              </div>
            </form>
          )}
        </div>
      </main>
    </div>
  );
};
