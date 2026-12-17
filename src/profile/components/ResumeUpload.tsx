import { useEffect, useState, type ChangeEvent } from "react";
import { getResume, removeResume, saveResume, type StoredResume } from "../../storage/resume-storage";
import { parseSavedResume } from "../../parser/import-resume";
const formatDate = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
  year: "numeric",
});

async function testParser() {
  try {
    const result = await parseSavedResume();

    console.table(result);

  } catch (error) {
    console.error(error);
  }
}

function fileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} ${bytes === 1 ? "byte" : "bytes"}`;
  if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
}

export function ResumeUpload() {
  const [resume, setResume] = useState<StoredResume>();
  const [operation, setOperation] = useState<"loading" | "saving" | "removing" | null>("loading");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    void getResume().then(saved => {
      if (active) setResume(saved);
    }).catch(() => {
      if (active) setError("Could not load your saved CV.");
    }).finally(() => {
      if (active) setOperation(null);
    });

    return () => { active = false; };
  }, []);

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file || operation) return;

    setOperation("saving");
    setError("");
    setMessage("");
    try {
      await saveResume(file);
      setResume(await getResume());
      setMessage(resume ? "CV replaced." : "CV saved.");
    } catch (reason) {
      setError(reason instanceof Error && !(reason instanceof DOMException)
        ? reason.message
        : "Could not save your CV. Try again.");
    } finally {
      setOperation(null);
    }
  }

  async function remove() {
    if (operation) return;
    setOperation("removing");
    setError("");
    setMessage("");
    try {
      await removeResume();
      setResume(undefined);
      setMessage("CV removed.");
    } catch {
      setError("Could not remove your CV. Try again.");
    } finally {
      setOperation(null);
    }
  }

  return (
    <section id="cv" className="profile-card profile-resume" aria-labelledby="cv-heading">
      <h2 id="cv-heading">Your CV</h2>
      <p id="cv-help" className="profile-muted">PDF or DOCX, up to 5 MB. Stored on this device.</p>
      <div className="profile-resume-file">
        <span className="profile-file-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            <path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9Z" />
            <path d="M14 3v6h6M8 13h8m-8 4h6" />
          </svg>
        </span>
        <div className="profile-file-details">
          <strong>{resume?.name ?? (operation === "loading" ? "Checking for a CV…" : "No saved CV")}</strong>
          {resume && (
            <span>{fileSize(resume.size)} · {formatDate.format(new Date(resume.uploadedAt))}</span>
          )}
        </div>
      </div>



      <button
        type="button"
        disabled={!resume || operation !== null}
        onClick={() => void testParser()}
      >
        Test Parser
      </button>




      <div className="profile-resume-actions">
        <label className="profile-action profile-action-primary profile-upload-button" data-disabled={operation !== null}>
          <input
            className="sr-only"
            type="file"
            accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            aria-describedby="cv-help"
            disabled={operation !== null}
            onChange={event => { void upload(event); }}
          />
          {operation === "saving" ? "Saving CV…" : resume ? "Replace CV" : "Upload CV"}
        </label>
        {resume && (
          <button className="profile-action profile-action-secondary" type="button" disabled={operation !== null} onClick={() => { void remove(); }}>
            {operation === "removing" ? "Removing…" : "Remove"}
          </button>
        )}
      </div>
      {error && <p className="profile-feedback profile-error" role="alert">{error}</p>}
      <p className="profile-feedback profile-success" role="status">{message}</p>
    </section>
  );
}
