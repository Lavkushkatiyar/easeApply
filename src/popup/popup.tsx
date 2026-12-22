import { FactSuggestions } from "../components/FactSuggestions";
import { ApplicationDraftPanel } from "./ApplicationDraftPanel";
import { ApplicationPanel } from "./ApplicationPanel";
import { DetectedFieldsPanel } from "./DetectedFieldsPanel";
import { IdlePanel } from "./IdlePanel";
import { PanelShell } from "./PanelShell";
import { useApplicationSession } from "./useApplicationSession";
import { useProfileStatus } from "./useProfileStatus";

const draftEndpoint = import.meta.env.VITE_DRAFT_API_URL?.trim();

export default function Popup() {
  const { current, scanStatus, action, notice, answerSaved, setAnswerSaved, scanActiveTab, handleAction } = useApplicationSession();
  const profileStatus = useProfileStatus();
  const { tabId, completed = false } = current ?? {};
  const { application, fields, detectedCount = 0, resumeDetected = false } = current?.result ?? {};
  const draftQuestions = [...new Set(fields?.flatMap(({ draftQuestion }) => draftQuestion ? [draftQuestion] : []))];
  const fillableDraftQuestions = fields?.flatMap(({ draftQuestion, draftFillAvailable }) =>
    draftQuestion && draftFillAvailable ? [draftQuestion] : [],
  ) ?? [];

  const panelNote = answerSaved
    ? "Saved for next time."
    : completed ? "Done! Your turn to review." : undefined;

  return (
    <PanelShell note={panelNote}>
      {profileStatus !== "Ready" || scanStatus !== "ready" || detectedCount === 0 ? (
        <IdlePanel
          scanStatus={scanStatus}
          profileStatus={profileStatus}
          onScan={() => { void scanActiveTab(true); }}
        />
      ) : fields ? (
        <DetectedFieldsPanel
          application={application}
          fields={fields}
          action={action}
          completed={completed}
          resumeDetected={resumeDetected}
          notice={notice}
          onAutofill={() => { void handleAction("fill"); }}
          onRescan={() => { void handleAction("review"); }}
          onReviewRemaining={() => { void handleAction("focus"); }}
          onAttachResume={() => { void handleAction("attach"); }}
        />
      ) : (
        <ApplicationPanel
          application={application}
          detectedCount={detectedCount}
          busy={action !== null}
          notice={notice}
          onStart={() => { void handleAction("review"); }}
        />
      )}
      {draftEndpoint && profileStatus === "Ready" && scanStatus === "ready" &&
        application?.company && application.title && draftQuestions.length > 0 && (
          <ApplicationDraftPanel
            key={JSON.stringify([tabId, current?.documentId, application.company, application.title, draftQuestions])}
            application={application}
            endpoint={draftEndpoint}
            questions={draftQuestions}
            fillableQuestions={fillableDraftQuestions}
            action={action}
            onFillDraft={(question, answer) => void handleAction("fillDraft", { application, question, answer })}
          />
        )}
      {profileStatus === "Ready" && tabId !== undefined && scanStatus === "ready" && (
        <div className="application-suggestions">
          <FactSuggestions activeTabId={tabId} onSaved={() => setAnswerSaved(true)} />
        </div>
      )}
    </PanelShell>
  );
}
