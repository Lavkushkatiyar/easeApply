import type { ApplicationDetails } from "../content/application-details";

interface ApplicationPanelProps {
  application?: ApplicationDetails;
  detectedCount: number;
  busy: boolean;
  notice: string;
  onStart: () => void;
}

export function ApplicationPanel({
  application, detectedCount, busy, notice, onStart,
}: ApplicationPanelProps) {
  const title = application?.title || "Application detected";
  const progress = `${detectedCount} ${detectedCount === 1 ? "field" : "fields"} detected`;

  return (
    <section className="application-panel" aria-labelledby="application-title">
      <div className="panel-card">
        <div>
          <h1 id="application-title">{title}</h1>
          {application?.company && <p className="application-company">{application.company}</p>}
          <p className="panel-description">
            Use your saved profile, work history, and answers to fill this form.
          </p>
        </div>
        <p className="application-progress" role="status">{progress}</p>
      </div>

      <button className="panel-button application-button" type="button" onClick={onStart} disabled={busy}>
        {busy ? "Scanning fields…" : "Start Application"}
      </button>
      {notice && <p className="application-notice" role="status">{notice}</p>}
    </section>
  );
}
