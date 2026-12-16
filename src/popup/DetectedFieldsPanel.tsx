import type { ReactNode } from "react";
import type { ApplicationDetails } from "../content/application-details";
import type { FieldReview } from "../content/content";

interface DetectedFieldsPanelProps {
  application?: ApplicationDetails;
  fields: FieldReview[];
  action: "review" | "fill" | null;
  notice: string;
  onAutofill: () => void;
  onRescan: () => void;
  children: ReactNode;
}

export function DetectedFieldsPanel({
  application, fields, action, notice, onAutofill, onRescan, children,
}: DetectedFieldsPanelProps) {
  const context = [application?.title, application?.company].filter(Boolean).join(" · ");
  const recognized = fields.filter(field => field.recognized).length;
  const filled = fields.filter(field => field.filled).length;

  return (
    <section className="application-panel" aria-labelledby="detected-fields-title">
      <div className="panel-card detected-card">
        <div role="status">
          {context && <p className="detected-context">{context}</p>}
          <h1 id="detected-fields-title">
            {fields.length} {fields.length === 1 ? "field" : "fields"} detected
          </h1>
          <p className="detected-progress">{filled} of {fields.length} filled</p>
        </div>

        <div className="detected-grid" aria-hidden="true">
          {fields.map(({ recognized: matched, filled: complete }, index) => (
            <span
              key={index}
              className="detected-cell"
              data-state={complete ? "filled" : matched ? "recognized" : "review"}
            >
              {complete && (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="m5 12 4 4L19 6" />
                </svg>
              )}
            </span>
          ))}
        </div>

        <dl className="detected-stats">
          <div><dt>Detected</dt><dd>{fields.length}</dd></div>
          <div><dt>Recognized</dt><dd>{recognized}</dd></div>
          <div><dt>Needs review</dt><dd>{fields.length - recognized}</dd></div>
        </dl>
      </div>

      <div className="detected-actions">
        <button className="panel-button application-button" type="button" onClick={onAutofill} disabled={action !== null || recognized === 0}>
          {action === "fill" ? "Filling…" : "Autofill"}
        </button>
        <button className="panel-button detected-rescan" type="button" onClick={onRescan} disabled={action !== null}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M20 10a8 8 0 1 0-.8 6.2M20 5v5h-5" />
          </svg>
          {action === "review" ? "Rescanning…" : "Rescan"}
        </button>
      </div>
      {notice && <p className="application-notice" role="status">{notice}</p>}
      <div className="application-suggestions">{children}</div>
    </section>
  );
}
