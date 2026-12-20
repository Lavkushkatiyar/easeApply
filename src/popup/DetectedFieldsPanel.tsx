import type { ReactNode } from "react";
import type { ApplicationDetails } from "../content/application-details";
import type { FieldReview } from "../content/content";

export type PanelAction = "review" | "fill" | "focus" | "attach";

interface DetectedFieldsPanelProps {
  application?: ApplicationDetails;
  fields: FieldReview[];
  action: PanelAction | null;
  resumeDetected: boolean;
  completed: boolean;
  notice: string;
  onAutofill: () => void;
  onRescan: () => void;
  onReviewRemaining: () => void;
  onAttachResume: () => void;
  children: ReactNode;
}

export function DetectedFieldsPanel({
  application, fields, action, completed, resumeDetected, notice, onAutofill, onRescan,
  onReviewRemaining, onAttachResume, children,
}: DetectedFieldsPanelProps) {
  const context = [application?.title, application?.company].filter(Boolean).join(" · ");
  const recognized = fields.filter(field => field.recognized).length;
  const filled = fields.filter(field => field.filled).length;
  const remaining = fields.length - filled;
  const fillable = fields.filter(field => field.recognized && !field.filled).length;
  const canFill = fillable > 0;

  return (
    <section className="application-panel" aria-labelledby="detected-fields-title">
      <div className="panel-card detected-card">
        <div role="status">
          {context && <p className="detected-context">{context}</p>}
          <h1 id="detected-fields-title">
            {completed
              ? `${filled} of ${fields.length} ${fields.length === 1 ? "field" : "fields"} filled`
              : `${fields.length} ${fields.length === 1 ? "field" : "fields"} detected`}
          </h1>
          <p className="detected-progress">
            {completed ? `${remaining} remaining` : `${filled} of ${fields.length} filled`}
          </p>
        </div>
        {completed && (
          <div
            className="results-progress"
            role="progressbar"
            aria-label="Application fields filled"
            aria-valuenow={filled}
            aria-valuemin={0}
            aria-valuemax={fields.length}
          >
            <span style={{ width: `${fields.length ? filled / fields.length * 100 : 0}%` }} />
          </div>
        )}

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
          <div><dt>{completed ? "Filled" : "Recognized"}</dt><dd>{completed ? filled : recognized}</dd></div>
          <div><dt>{completed ? "Remaining" : "Needs review"}</dt><dd>{completed ? remaining : remaining - fillable}</dd></div>
        </dl>
      </div>

      {!completed && !canFill && remaining > 0 && (
        <p className="application-notice" role="status">
          No saved answers match the remaining fields. Review them or update your profile and rescan.
        </p>
      )}
      {(completed || !canFill) && remaining > 0 && (
        <button className="panel-button application-button" type="button" onClick={onReviewRemaining} disabled={action !== null}>
          {action === "focus" ? "Finding next field…" : "Review Remaining"}
        </button>
      )}
      {(!completed || canFill) && (
        <div className="detected-actions">
          {canFill && (
            <button className="panel-button application-button" type="button" onClick={onAutofill} disabled={action !== null}>
              {action === "fill" ? "Filling…" : "Autofill"}
            </button>
          )}
          <button className="panel-button detected-rescan" type="button" onClick={onRescan} disabled={action !== null}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M20 10a8 8 0 1 0-.8 6.2M20 5v5h-5" />
            </svg>
            {action === "review" ? "Rescanning…" : "Rescan"}
          </button>
        </div>
      )}
      {resumeDetected && (
        <button className="panel-button detected-rescan" type="button" onClick={onAttachResume} disabled={action !== null}>
          {action === "attach" ? "Attaching CV…" : "Attach CV"}
        </button>
      )}
      {notice && <p className="application-notice" role="status">{notice}</p>}
      <div className="application-suggestions">{children}</div>
    </section>
  );
}
