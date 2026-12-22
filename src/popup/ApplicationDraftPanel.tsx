import { useEffect, useRef, useState } from "react";
import type { ApplicationDetails } from "../content/application-details";
import { draftApplicationAnswer } from "./application-draft";
import { createDraftProvider } from "./draft-client";
import type { PanelAction } from "./DetectedFieldsPanel";

interface ApplicationDraftPanelProps {
  application: ApplicationDetails;
  endpoint: string;
  questions: string[];
  fillableQuestions: string[];
  action: PanelAction | null;
  onFillDraft: (question: string, answer: string) => void;
}

export function ApplicationDraftPanel({ application, endpoint, questions, fillableQuestions, action, onFillDraft }: ApplicationDraftPanelProps) {
  const [question, setQuestion] = useState(questions[0]);
  const [answer, setAnswer] = useState<string>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const request = useRef<AbortController | null>(null);

  useEffect(() => () => request.current?.abort(), []);

  async function generateDraft() {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setError("");
    setAnswer(undefined);

    try {
      const provider = createDraftProvider(endpoint, controller.signal);
      const { companySummary, roleSummary } = application;
      const draft = await draftApplicationAnswer(provider, { application, question, companySummary, roleSummary });
      if (!controller.signal.aborted) setAnswer(draft);
    } catch (issue) {
      if (!controller.signal.aborted) {
        setError(issue instanceof Error ? issue.message : "Could not generate a draft.");
      }
    } finally {
      request.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  return (
    <section className="panel-card suggestion-card draft-card" aria-labelledby="draft-title">
      <h2 id="draft-title">Application draft</h2>
      {questions.length > 1 ? (
        <label>
          Question
          <select value={question} disabled={busy || action === "fillDraft"} onChange={event => {
            setQuestion(event.target.value);
            setAnswer(undefined);
            setError("");
          }}>
            {questions.map(text => <option key={text}>{text}</option>)}
          </select>
        </label>
      ) : <p className="suggestion-question">{question}</p>}
      <p className="application-notice">Drafting sends selected profile details to your drafting service.</p>
      <button type="button" className="panel-button application-button" disabled={busy || action !== null} onClick={() => void generateDraft()}>
        {busy ? "Drafting…" : "Draft answer"}
      </button>
      {error && <p className="application-notice" role="alert">{error}</p>}
      {answer !== undefined && (
        <>
          <label>
            Review draft
            <textarea rows={6} value={answer} disabled={action === "fillDraft"}
              onChange={event => setAnswer(event.target.value)} />
          </label>
          {fillableQuestions.includes(question) && (
            <button type="button" className="panel-button application-button"
              disabled={busy || action !== null || !answer.trim()}
              onClick={() => onFillDraft(question, answer)}>
              {action === "fillDraft" ? "Filling…" : "Fill draft"}
            </button>
          )}
        </>
      )}
    </section>
  );
}
