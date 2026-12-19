
import { recognize, type Predictions } from "../content/recognition";
import { predictQuestions } from "./embeddings";
import { useCallback, useEffect, useRef, useState } from "react";
import { FactSuggestions } from "../components/FactSuggestions";
import { getProfile } from "../storage/profile-storage";
import { getResume } from "../storage/resume-storage";
import { getResumePayload } from "./resume-client";
import type { ExtensionMessage, ExtensionResponse, FieldReview } from "../content/content";
import { DetectedFieldsPanel, type PanelAction } from "./DetectedFieldsPanel";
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
  const [action, setAction] = useState<PanelAction | null>(null);
  const [resumeDetected, setResumeDetected] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [answerSaved, setAnswerSaved] = useState(false);
  const [notice, setNotice] = useState("");
  const [fields, setFields] = useState<FieldReview[] | null>(null);
  const [application, setApplication] = useState<ApplicationDetails>();

  const [scanStatus, setScanStatus] = useState<ScanStatus>("scanning");
  const [profileStatus, setProfileStatus] = useState<ProfileStatus>("Checking…");
  const openedSetup = useRef(false);
  const scanRequest = useRef(0);
  const scannedDocument = useRef<{ tabId: number; documentId: string; predictions: Predictions } | null>(null);

  const scanActiveTab = useCallback(async (): Promise<void> => {
    const request = ++scanRequest.current;
    setScanStatus("scanning");
    setNotice("");
    setFields(null);
    setCompleted(false);
    setAnswerSaved(false);
    scannedDocument.current = null;
    setResumeDetected(false);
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
      scannedDocument.current = { tabId: tab.id, documentId: injection.documentId, predictions: {} };
      setResumeDetected(Boolean(response.resumeDetected));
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
        if (!ready && !openedSetup.current) {
          openedSetup.current = true;
          const url = chrome.runtime.getURL("profile/index.html");
          const existing = await chrome.tabs.query({ currentWindow: true, url });
          if (current !== request) return;
          if (existing[0]?.id !== undefined) await chrome.tabs.update(existing[0].id, { active: true });
          else await chrome.tabs.create({ url });
        }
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

  const handleAction = async (nextAction: PanelAction): Promise<void> => {
    const scanned = scannedDocument.current;
    if (action || !scanned) return;

    const request = scanRequest.current;
    const target = { documentId: scanned.documentId };
    const notices: string[] = [];
    setAction(nextAction);
    setNotice("");

    try {
      const types: Record<PanelAction, ExtensionMessage["type"]> = {
        review: "REVIEW_FIELDS",
        fill: "AUTOFILL_FIELDS",
        attach: "UPLOAD_RESUME",
        focus: "FOCUS_REMAINING",
      };
      const message: ExtensionMessage = { type: types[nextAction], predictions: scanned.predictions };

      if (nextAction === "review" || nextAction === "fill") {
        const { questions } = await chrome.tabs.sendMessage(scanned.tabId, { type: "GET_QUESTIONS" }, target);
        try {
          message.predictions = await recognize(questions, predictQuestions);
        } catch (error) {
          console.warn("MiniLM unavailable", error);
          message.predictions = {};
          notices.push("Model unavailable. Used exact matches only.");
        }
      }

      try {
        if (nextAction === "review") message.resumeAvailable = Boolean(await getResume());
        if (nextAction === "attach" || (nextAction === "fill" && resumeDetected)) {
          message.resume = await getResumePayload();
          if (!message.resume) notices.push("No saved CV found. Add one in your profile.");
        }
      } catch {
        notices.push("Could not read the saved CV.");
      }

      const tab = await getActiveTab();
      if (request !== scanRequest.current) return;
      if (tab?.id !== scanned.tabId) {
        setNotice("Tab changed. Return to the application and try again.");
        return;
      }
      if (nextAction === "attach" && !message.resume) {
        setNotice(notices.join(" "));
        return;
      }

      const response: ExtensionResponse = await chrome.tabs.sendMessage(scanned.tabId, message, target);
      if (request !== scanRequest.current) return;
      if (response.error || !Array.isArray(response.fields)) {
        setNotice(response.error ?? "Could not read the application fields.");
        return;
      }

      scanned.predictions = message.predictions ?? {};
      setDetectedCount(response.fields.length);
      setFields(response.fields);
      setResumeDetected(Boolean(response.resumeDetected));

      if (response.resumeError) notices.push(response.resumeError);
      if (response.resumeAttached) notices.push("CV attached.");
      if (response.focused) notices.push("Moved to the next empty field on the application.");
      setNotice(notices.join(" "));

      if (nextAction === "fill") {
        setAnswerSaved(false);
        setCompleted(true);
      }
    } catch {
      if (request === scanRequest.current) setNotice("Could not access this form. Reopen the panel on the form tab.");
    } finally {
      setAction(null);
    }
  };

  const panelNote = answerSaved
    ? "Saved for next time."
    : completed ? "Done! Your turn to review." : undefined;

  return (
    <PanelShell note={panelNote}>
      {profileStatus !== "Ready" || scanStatus !== "ready" || detectedCount === 0 ? (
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
          resumeDetected={resumeDetected}
          notice={notice}
          onAutofill={() => { void handleAction("fill"); }}
          onRescan={() => { void handleAction("review"); }}
          onReviewRemaining={() => { void handleAction("focus"); }}
          onAttachResume={() => { void handleAction("attach"); }}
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
