import pip from "./assets/pip.webp";
import "./idle-panel.css";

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
  const [title, description] = scanCopy[scanStatus];

  return (
    <main className="idle-panel">
      <header className="idle-header">
        <div className="idle-brand">
          <svg width="30" height="30" viewBox="0 0 32 32" aria-hidden="true">
            <path d="M16 3 5 27h6.5L16 16.5 20.5 27H27Z" fill="#123e2f" />
            <path d="M16 3 5 27h6.5l6.3-14.8Z" fill="#1c5b45" />
            <path d="m16 16.5-4.5 10.5h9Z" fill="#bb9455" />
            <path d="m16 16.5 4.5 10.5h4l-6.7-14.8Z" fill="#d2ad6e" />
          </svg>
          <span>ApplyEase</span>
        </div>
        <a
          className="idle-profile-button"
          href="../profile/index.html"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Open profile dashboard"
          title="Open profile dashboard"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
            <circle cx="12" cy="8" r="3.2" />
            <path d="M5 20v-1.4a6.4 6.4 0 0 1 6.4-6.4h1.2a6.4 6.4 0 0 1 6.4 6.4V20" strokeLinecap="round" />
          </svg>
        </a>
      </header>

      <section className="idle-content" aria-labelledby="idle-title">
        <div className="idle-card">
          <div role="status">
            <h1 id="idle-title">{title}</h1>
            <p className="idle-description">{description}</p>
          </div>
          <div className="idle-readiness">
            <span>Profile readiness</span>
            <span className={profileStatus === "Ready" ? "idle-profile-ready" : "idle-profile-status"}>
              {profileStatus}
            </span>
          </div>
          <button className="idle-scan-button" type="button" onClick={onScan} disabled={scanStatus === "scanning"}>
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M20 10a8 8 0 1 0-.8 6.2M20 5v5h-5" />
            </svg>
            {scanStatus === "scanning" ? "Scanning…" : "Scan again"}
          </button>
        </div>
      </section>

      <footer className="idle-footer">
        <img className="idle-pip" src={pip} width="96" height="96" alt="Pip, the ApplyEase folded-paper assistant" />
        <p className="idle-pip-note">Ready to apply when you are.</p>
      </footer>
    </main>
  );
}
