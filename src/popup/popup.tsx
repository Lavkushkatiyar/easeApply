
import { recognize, type Predictions } from "../content/recognition";
import { predictQuestions } from "./embeddings";
import { useEffect, useState } from "react";
import { FactSuggestions } from "../components/FactSuggestions";
import { uploadSavedResume, getResumePayload } from "./resume-client";
const getActiveTab = async () => {
  const [tab] = await chrome.tabs.query({
    active: true,
    currentWindow: true,
  });

  return tab;
};

const executeScript = async (tabId: number) =>
  chrome.scripting.executeScript({
    target: { tabId },
    files: ["content/content.js"],
  });

export default function Popup() {
  const [tabId, setTabId] = useState<number | null>(null);
  const [detectedCount, setDetectedCount] = useState(0);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [filledCount, setFilledCount] = useState(0);

  useEffect(() => {
    const loadFields = async (): Promise<void> => {
      try {
        const tab = await getActiveTab();
        if (tab?.id === undefined) return;

        setTabId(tab.id);
        await executeScript(tab.id);

        const response = await chrome.tabs.sendMessage(tab.id, {
          type: "DETECT_FIELDS",
        });
        setDetectedCount(response.detectedCount);
      } catch (error) {
        console.error("[ApplyEase] Field detection failed:", error);
      }
    };

    void loadFields();
  }, []);

  const handleAutofill = async (): Promise<void> => {
    if (busy) return;
    setBusy(true);
    setNotice("");
    try {
      const tab = await getActiveTab();
      if (tab?.id === undefined) throw new Error("No active tab");
      const tabId = tab.id;
      const [injection] = await executeScript(tabId);
      const target = { documentId: injection.documentId };
      const { questions } = await chrome.tabs.sendMessage(tabId, { type: "GET_QUESTIONS" }, target);
      let predictions: Predictions = {};
      try {
        predictions = await recognize(questions, predictQuestions);
      } catch (error) {
        console.warn("MiniLM unavailable", error);
        setNotice("Model unavailable. Used exact matches only.");
      }
      if ((await getActiveTab())?.id !== tabId) {
        setNotice("Tab changed. Click Autofill again.");
        return;
      }
      const resume = await getResumePayload();

      const response = await chrome.tabs.sendMessage(tabId, {
        type: "AUTOFILL_FIELDS",
        predictions,
        resume,
      });
      if (response.error) {
        setNotice(response.error);
        return;
      }
      setDetectedCount(response.detectedCount);
      setFilledCount(response.filledCount);
    } catch {
      setNotice("Could not access this form. Reopen the panel on the form tab.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="flex min-h-screen w-full flex-col bg-[#FAF9F6] p-6 text-[#252923]">
      <header className="flex items-center justify-between">
        <h1 className="text-xl font-bold">
          Apply<span className="text-[#286747]">Ease</span>
        </h1>

        <a
          href="../profile/index.html"
          target="_blank"
          rel="noopener noreferrer"
          className="text-xs font-medium text-[#286747] hover:underline"
        >
          Manage profile
        </a>
      </header>
      <button
        onClick={async () => {
          const result = await uploadSavedResume(tabId ?? 0);
          console.log(result);
        }}
      >
        Attach Resume
      </button>
      <section className="mt-6">
        <div className="flex items-center justify-between text-sm">
          <p>Fields detected</p>
          <span className="font-semibold">{detectedCount}</span>
        </div>

        <div className="mt-4 grid grid-cols-10 gap-2">
          {Array.from({ length: detectedCount }, (_, index) => {
            const isFilled = index < filledCount;

            return (
              <div
                key={index}
                className={`flex size-5 items-center justify-center rounded border text-xs ${isFilled
                  ? "border-[#286747] bg-[#286747] text-white"
                  : "border-gray-300 bg-white"
                  }`}
              >
                {isFilled && "✓"}
              </div>
            );
          })}
        </div>

        <p className="mt-4 text-sm text-gray-600">
          {filledCount} / {detectedCount} fields filled
        </p>
      </section>

      {notice && <p role="status">{notice}</p>}
      <button
        disabled={busy}
        onClick={handleAutofill}
        className="mt-6 w-full rounded-md bg-[#286747] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#1F5138]"
      >
        {busy ? "Filling…" : "Autofill"}
      </button>
      {tabId !== null && <FactSuggestions activeTabId={tabId} />}
    </main>
  );
}
