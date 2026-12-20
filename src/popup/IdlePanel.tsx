export type ScanStatus = "scanning" | "ready" | "unavailable";
export type ProfileStatus = "Checking…" | "Ready" | "Needs setup" | "Unavailable";

interface IdlePanelProps {
  scanStatus: ScanStatus;
  profileStatus: ProfileStatus;
  onScan: () => void;
}

const scanCopy = {
  scanning: ["Checking this page", "Looking for an application form in your active tab."],
  ready: ["No application detected", "Open a job application form in your active tab to fill it with your saved profile."],
  unavailable: ["Can’t scan this tab", "Switch to a tab with a job application form, then try again."],
} satisfies Record<ScanStatus, [string, string]>;

export function IdlePanel({ scanStatus, profileStatus, onScan }: IdlePanelProps) {
  if (profileStatus !== "Ready") {
    return (
      <section className="panel-card" role="status">
        <h1>{profileStatus === "Checking…" ? "Checking your profile" :
          profileStatus === "Unavailable" ? "Can’t open your profile" : "Set up your ApplyEase profile"}</h1>
        {profileStatus !== "Checking…" && (
          <>
            <p className="panel-description">Save your first name, last name and email, then return to your application.</p>
            <a className="panel-button" href="../profile/index.html" target="_blank" rel="noopener noreferrer">Open profile</a>
          </>
        )}
      </section>
    );
  }
  const [title, description] = scanCopy[scanStatus];

  return (
    <section className="panel-card" aria-labelledby="idle-title">
      <div role="status">
        <h1 id="idle-title">{title}</h1>
        <p className="panel-description">{description}</p>
      </div>
      <div className="idle-readiness">
        <span>Profile readiness</span>
        <span className={profileStatus === "Ready" ? "idle-profile-ready" : "idle-profile-status"}>
          {profileStatus}
        </span>
      </div>
      <button className="panel-button" type="button" onClick={onScan} disabled={scanStatus === "scanning"}>
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M20 10a8 8 0 1 0-.8 6.2M20 5v5h-5" />
        </svg>
        {scanStatus === "scanning" ? "Scanning…" : "Scan again"}
      </button>
    </section>
  );
}
