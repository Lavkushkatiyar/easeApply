import type { ReactNode } from "react";
import pip from "./assets/pip.webp";
import "./panel.css";

interface PanelShellProps {
  children: ReactNode;
  note?: string;
}

export function PanelShell({ children, note = "Ready to apply when you are." }: PanelShellProps) {
  return (
    <main className="panel-shell">
      <header className="panel-header">
        <div className="panel-brand">
          <svg width="30" height="30" viewBox="0 0 32 32" aria-hidden="true">
            <path d="M16 3 5 27h6.5L16 16.5 20.5 27H27Z" fill="#123e2f" />
            <path d="M16 3 5 27h6.5l6.3-14.8Z" fill="#1c5b45" />
            <path d="m16 16.5-4.5 10.5h9Z" fill="#bb9455" />
            <path d="m16 16.5 4.5 10.5h4l-6.7-14.8Z" fill="#d2ad6e" />
          </svg>
          <span>ApplyEase</span>
        </div>
        <a
          className="panel-profile-button"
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

      <div className="panel-content">{children}</div>

      <footer className="panel-footer">
        <img className="panel-pip" src={pip} width="96" height="96" alt="Pip, the ApplyEase folded-paper assistant" />
        <p className="panel-pip-note" role="status">{note}</p>
      </footer>
    </main>
  );
}
