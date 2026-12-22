import { useEffect, useRef, useState } from "react";
import type { ApplicationDetails } from "../content/application-details";
import { draftApplicationAnswer } from "./application-draft";
import { createDraftProvider } from "./draft-client";

interface ApplicationDraftPanelProps {
  application: ApplicationDetails;
  endpoint: string;
  questions: string[];
}

export function ApplicationDraftPanel({ application, endpoint, questions }: ApplicationDraftPanelProps) {
  const [question, setQuestion] = useState(questions[0]);
  const [useSavedProfile, setUseSavedProfile] = useState(false);
  const [accessToken, setAccessToken] = useState("");
  const [answer, setAnswer] = useState("");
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
    setAnswer("");

    try {
      const provider = createDraftProvider(endpoint, accessToken.trim(), controller.signal);
      const draft = await draftApplicationAnswer(provider, { application, question }, { useSavedProfile });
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
          <select value={question} disabled={busy} onChange={event => {
            setQuestion(event.target.value);
            setAnswer("");
            setError("");
          }}>
            {questions.map(text => <option key={text}>{text}</option>)}
          </select>
        </label>
      ) : <p className="suggestion-question">{question}</p>}
      <label className="draft-profile-option">
        <input type="checkbox" checked={useSavedProfile} disabled={busy}
          onChange={event => setUseSavedProfile(event.target.checked)} />
        Send selected skills, projects, and work experience to the drafting service
      </label>
      <details>
        <summary>Draft access token</summary>
        <input type="password" autoComplete="off" aria-label="Draft access token" disabled={busy}
          value={accessToken} onChange={event => setAccessToken(event.target.value)} />
      </details>
      <button type="button" className="panel-button application-button" disabled={busy} onClick={() => void generateDraft()}>
        {busy ? "Drafting…" : "Draft answer"}
      </button>
      {error && <p className="application-notice" role="alert">{error}</p>}
      {answer && (
        <label>
          Review draft
          <textarea rows={6} defaultValue={answer} />
        </label>
      )}
    </section>
  );
}
