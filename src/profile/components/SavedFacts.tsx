import { useEffect, useState } from "react";
import { getFacts, saveFact, type FactDictionary } from "../../storage/fact-storage";

export function SavedFacts() {
  const [facts, setFacts] = useState<FactDictionary>();
  const [editing, setEditing] = useState<string>();
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const storage = globalThis.chrome?.storage?.local;

  useEffect(() => {
    if (!storage) return;
    let active = true;
    let revision = 0;
    async function refresh() {
      const request = ++revision;
      try {
        const saved = await getFacts();
        if (active && request === revision) {
          setFacts(saved);
          setError("");
        }
      } catch {
        if (active && request === revision) setError("Could not load saved facts. Reload the page to try again.");
      }
    }
    function onChange(changes: Record<string, chrome.storage.StorageChange>) {
      if (changes.savedFacts) void refresh();
    }
    storage.onChanged.addListener(onChange);
    void refresh();
    return () => {
      active = false;
      storage.onChanged.removeListener(onChange);
    };
  }, [storage]);

  async function save() {
    if (!editing || !facts || saving || !draft.trim()) return;
    const fact = facts[editing];
    setSaving(true);
    setError("");
    try {
      await saveFact(fact.question, Array.isArray(fact.answer) ? draft.split("\n") : draft);
      setEditing(undefined);
      setNotice("Answer saved.");
    } catch {
      setError("Could not save this answer. Try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section id="facts" className="profile-card" aria-labelledby="facts-heading">
      <h2 id="facts-heading">Saved facts</h2>
      <p className="mt-1 text-sm text-[#777C74]">
        {!storage ? "Open your profile in the ApplyEase extension to view and edit saved answers."
          : !facts ? (error ? "" : "Loading saved facts…")
          : Object.keys(facts).length === 0 ? "Answers you save while filling out applications will appear here."
          : "ApplyEase uses these answers when it finds matching questions on applications."}
      </p>
      {Object.entries(facts ?? {}).map(([key, { question, answer }]) => (
        <div key={key} className="mt-4 border-t border-[#e2dfd5] pt-4 text-sm wrap-anywhere">
          {editing === key ? (
            <>
              <label className="block font-semibold" htmlFor="fact-answer">{question}</label>
              {Array.isArray(answer) && <p className="profile-muted">Enter one choice per line.</p>}
              <textarea
                id="fact-answer"
                className="my-2 w-full rounded-xl border p-3"
                rows={Array.isArray(answer) ? Math.max(3, answer.length) : 3}
                autoFocus
                disabled={saving}
                value={draft}
                onChange={event => setDraft(event.target.value)}
              />
              <div className="flex justify-end gap-2">
                <button type="button" className="profile-action profile-action-secondary" disabled={saving}
                  onClick={() => { setEditing(undefined); setError(""); }}>Cancel</button>
                <button type="button" className="profile-action profile-action-primary" disabled={saving || !draft.trim()}
                  onClick={() => void save()}>{saving ? "Saving…" : "Save answer"}</button>
              </div>
            </>
          ) : (
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="font-semibold">{question}</h3>
                <p className="mt-1 whitespace-pre-wrap">{Array.isArray(answer) ? answer.join("\n") : answer}</p>
              </div>
              {!editing && (
                <button type="button" aria-label={`Edit answer for ${question}`}
                  className="font-semibold text-[#174c39] hover:underline"
                  onClick={() => {
                    setDraft(Array.isArray(answer) ? answer.join("\n") : answer);
                    setEditing(key);
                    setNotice("");
                  }}>Edit</button>
              )}
            </div>
          )}
        </div>
      ))}
      {error && <p className="profile-feedback profile-error mt-3" role="alert">{error}</p>}
      <p className="profile-feedback profile-success mt-3" role="status">{notice}</p>
    </section>
  );
}
