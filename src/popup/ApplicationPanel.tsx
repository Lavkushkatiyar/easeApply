import type { ReactNode } from "react";
import type { ApplicationDetails } from "../content/application-details";

interface ApplicationPanelProps {
  application?: ApplicationDetails;
  detectedCount: number;
  filledCount: number | null;
  busy: boolean;
  notice: string;
  onStart: () => void;
  children: ReactNode;
}

export function ApplicationPanel({
  application, detectedCount, filledCount, busy, notice, onStart, children,
}: ApplicationPanelProps) {
  const title = application?.title || "Application detected";
  const progress = filledCount === null
    ? `${detectedCount} ${detectedCount === 1 ? "field" : "fields"} detected`
    : `${filledCount} of ${detectedCount} fields filled`;

  return (
    <section className="application-panel" aria-labelledby="application-title">
      <div className="panel-card">
        <div>
          <h1 id="application-title">{title}</h1>
          {application?.company && <p className="application-company">{application.company}</p>}
          <p className="panel-description">
            {filledCount === null
              ? "Use your saved profile, work history, and answers to fill this form."
              : "Review your answers on the application before submitting."}
          </p>
        </div>
        <p className="application-progress" role="status">{progress}</p>
      </div>

      <button className="panel-button application-button" type="button" onClick={onStart} disabled={busy}>
        {busy ? "Filling application…" : filledCount === null ? "Start Application" : "Autofill again"}
      </button>
      {notice && <p className="application-notice" role="status">{notice}</p>}
      <div className="application-suggestions">{children}</div>
    </section>
  );
}
