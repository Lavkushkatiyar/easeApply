
import { recognize, type Predictions } from "../content/recognition";
import { predictQuestions } from "./embeddings";
import { useCallback, useEffect, useRef, useState } from "react";
import { FactSuggestions } from "../components/FactSuggestions";
import { getProfile } from "../storage/profile-storage";
import type { FieldReview } from "../content/content";
import { DetectedFieldsPanel } from "./DetectedFieldsPanel";
import type { ApplicationDetails } from "../content/application-details";
import { ApplicationPanel } from "./ApplicationPanel";
import { PanelShell } from "./PanelShell";
import { IdlePanel, type ProfileStatus, type ScanStatus } from "./IdlePanel";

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
  const [action, setAction] = useState<"review" | "fill" | "focus" | null>(null);
  const [completed, setCompleted] = useState(false);
  const [answerSaved, setAnswerSaved] = useState(false);
  const [notice, setNotice] = useState("");
  const [fields, setFields] = useState<FieldReview[] | null>(null);
  const [application, setApplication] = useState<ApplicationDetails>();

  const [scanStatus, setScanStatus] = useState<ScanStatus>("scanning");
  const [profileStatus, setProfileStatus] = useState<ProfileStatus>("Checking…");
  const scanRequest = useRef(0);
  const resultDocument = useRef<{ tabId: number; documentId: string; predictions: Predictions } | null>(null);

  const scanActiveTab = useCallback(async (): Promise<void> => {
    const request = ++scanRequest.current;
    setScanStatus("scanning");
    setNotice("");
    setFields(null);
    setCompleted(false);
    setAnswerSaved(false);
    resultDocument.current = null;
    setApplication(undefined);

    try {
      const tab = await getActiveTab();
      if (request !== scanRequest.current) return;
      if (tab?.id === undefined) {
        setScanStatus("unavailable");
        return;
      }

      const [injection] = await executeScript(tab.id);
      const response = await chrome.tabs.sendMessage(
        tab.id, { type: "DETECT_FIELDS" }, { documentId: injection.documentId },
      );
      if (request !== scanRequest.current) return;
      if (typeof response?.detectedCount !== "number") {
        setScanStatus("unavailable");
        return;
      }
      setTabId(tab.id);
      setDetectedCount(response.detectedCount);
      setApplication(response.application);
      setScanStatus("ready");
    } catch {
      if (request === scanRequest.current) setScanStatus("unavailable");
    }
  }, []);

  useEffect(() => {
    const onActivated = () => { void scanActiveTab(); };
    const onUpdated = (
      _tabId: number,
      change: chrome.tabs.OnUpdatedInfo,
      tab: chrome.tabs.Tab,
    ) => {
      if (tab.active && change.status === "complete") void scanActiveTab();
    };

    chrome.tabs.onActivated.addListener(onActivated);
    chrome.tabs.onUpdated.addListener(onUpdated);
    void scanActiveTab();
    return () => {
      scanRequest.current++;
      chrome.tabs.onActivated.removeListener(onActivated);
      chrome.tabs.onUpdated.removeListener(onUpdated);
    };
  }, [scanActiveTab]);

  useEffect(() => {
    let request = 0;
    const loadProfileStatus = async () => {
      const current = ++request;
      try {
        const profile = await getProfile();
        if (current !== request) return;
        const ready = profile?.firstName.trim() && profile.lastName.trim() && profile.email.trim();
        setProfileStatus(ready ? "Ready" : "Needs setup");
      } catch {
        if (current === request) setProfileStatus("Unavailable");
      }
    };
    const onProfileChange = (changes: Record<string, chrome.storage.StorageChange>) => {
      if (Object.hasOwn(changes, "userProfile")) void loadProfileStatus();
    };

    chrome.storage.local.onChanged.addListener(onProfileChange);
    void loadProfileStatus();
    return () => {
      request++;
      chrome.storage.local.onChanged.removeListener(onProfileChange);
    };
  }, []);

  const handleAction = async (nextAction: "review" | "fill"): Promise<void> => {
    if (action) return;
    const request = scanRequest.current;
    setAction(nextAction);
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
        if (request === scanRequest.current) setNotice("Model unavailable. Used exact matches only.");
      }
      const activeTab = await getActiveTab();
      if (request !== scanRequest.current) return;
      if (activeTab?.id !== tabId) {
        setNotice("Tab changed. Return to the application and try again.");
        return;
      }
      const response = await chrome.tabs.sendMessage(
        tabId, { type: nextAction === "review" ? "REVIEW_FIELDS" : "AUTOFILL_FIELDS", predictions }, target,
      );
      if (request !== scanRequest.current) return;
      if (response.error) {
        setNotice(response.error);
        return;
      }
      setDetectedCount(response.fields.length);
      setFields(response.fields);
      if (nextAction === "fill") {
        resultDocument.current = { tabId, documentId: injection.documentId, predictions };
        setAnswerSaved(false);
        setCompleted(true);
      }
    } catch {
      if (request === scanRequest.current) setNotice("Could not access this form. Reopen the panel on the form tab.");
    } finally {
      setAction(null);
    }
  };

  const reviewRemaining = async (): Promise<void> => {
    const result = resultDocument.current;
    if (action || !result) return;
    const request = scanRequest.current;
    setAction("focus");
    setNotice("");

    try {
      const tab = await getActiveTab();
      if (request !== scanRequest.current) return;
      if (tab?.id !== result.tabId) {
        setNotice("Return to the application tab to review its fields.");
        return;
      }
      const response = await chrome.tabs.sendMessage(
        result.tabId,
        { type: "FOCUS_REMAINING", predictions: result.predictions },
        { documentId: result.documentId },
      );
      if (request !== scanRequest.current) return;
      if (response.error) {
        setNotice(response.error);
        return;
      }
      setFields(response.fields);
      setNotice(response.focused ? "Moved to the next empty field on the application." : "");
    } catch {
      if (request === scanRequest.current) setNotice("Could not review this form. Rescan the application tab.");
    } finally {
      setAction(null);
    }
  };

  const panelNote = answerSaved
    ? "Saved for next time."
    : completed ? "Done! Your turn to review." : undefined;

  return (
    <PanelShell note={panelNote}>
      {scanStatus !== "ready" || detectedCount === 0 ? (
        <IdlePanel
          scanStatus={scanStatus}
          profileStatus={profileStatus}
          onScan={() => { void scanActiveTab(); }}
        />
      ) : fields ? (
        <DetectedFieldsPanel
          application={application}
          fields={fields}
          action={action}
          completed={completed}
          notice={notice}
          onAutofill={() => { void handleAction("fill"); }}
          onRescan={() => { void handleAction("review"); }}
          onReviewRemaining={() => { void reviewRemaining(); }}
        >
          {tabId !== null && <FactSuggestions activeTabId={tabId} onSaved={() => setAnswerSaved(true)} />}
        </DetectedFieldsPanel>
      ) : (
        <ApplicationPanel
          application={application}
          detectedCount={detectedCount}
          busy={action !== null}
          notice={notice}
          onStart={() => { void handleAction("review"); }}
        />
      )}
    </PanelShell>
  );
}
