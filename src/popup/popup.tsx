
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

  const sessions = useRef(new Map<number, {
    documentId: string;
    predictions: Predictions;
    result: ExtensionResponse;
    completed: boolean;
  }>());
  const active = useRef<number | undefined>(undefined);
  const busy = useRef(false);
  const pending = useRef(false);

  const scanActiveTab = useCallback(async (refresh = false): Promise<void> => {
    const request = ++scanRequest.current;
    if (!refresh) {
      setScanStatus("scanning");
      setNotice("");
      setAnswerSaved(false);
      setAction(null);
      busy.current = false;
      pending.current = false;
      scannedDocument.current = null;
    }
    try {
      const tab = await getActiveTab();
      if (request !== scanRequest.current) return;
      active.current = tab?.id;
      if (tab?.id === undefined) {
        setScanStatus("unavailable");
        return;
      }

      const cached = sessions.current.get(tab.id);
      const injection = refresh && cached ? cached : (await executeScript(tab.id))[0];
      if (request !== scanRequest.current) return;
      const session = cached?.documentId === injection.documentId ? cached : undefined;
      const predictions = session?.predictions ?? {};
      const target = { documentId: injection.documentId };
      let response = session?.result;
      if (refresh || !response) {
        response = await chrome.tabs.sendMessage(tab.id, { type: "DETECT_FIELDS" }, target) as ExtensionResponse;
        if (session?.result.fields && response.detectedCount) {
          const review = await chrome.tabs.sendMessage(tab.id, {
            type: "REVIEW_FIELDS", predictions, resumeAvailable: Boolean(await getResume()),
          }, target);
          if (review.fields) response = { ...response, ...review };
        }
      }
      if (request !== scanRequest.current) return;
      if (typeof response?.detectedCount !== "number") {
        setScanStatus("unavailable");
        return;
      }
      if (refresh && session?.result.fields && session.result.resumeConfirmed !== response.resumeConfirmed) {
        setNotice(response.resumeConfirmed ? "CV attached." : "");
      }
      const completed = session?.completed ?? false;
      sessions.current.set(tab.id, { ...target, predictions, result: response, completed });
      scannedDocument.current = { tabId: tab.id, ...target, predictions };
      setFields(response.fields ?? null);
      setCompleted(completed);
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

    const remove = (id: number) => { sessions.current.delete(id); };
    const onChange = (message: {type: string; newStep?: boolean}, sender: chrome.runtime.MessageSender) => {
      const id = sender.tab?.id;
      if (message.type !== "FORM_CHANGED" || id === undefined) return;
      const session = sessions.current.get(id);
      if (session && sender.documentId !== session.documentId) return;
      if (message.newStep || id !== active.current) remove(id);
      if (id !== active.current) return;
      if (!message.newStep && busy.current) pending.current = true;
      else void scanActiveTab(!message.newStep);
    };
    chrome.runtime.onMessage.addListener(onChange);
    chrome.tabs.onRemoved.addListener(remove);
    chrome.tabs.onActivated.addListener(onActivated);
    chrome.tabs.onUpdated.addListener(onUpdated);
    void scanActiveTab();
    return () => {
      scanRequest.current++;
      chrome.runtime.onMessage.removeListener(onChange);
      chrome.tabs.onRemoved.removeListener(remove);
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

    const request = ++scanRequest.current;
    const target = { documentId: scanned.documentId };
    const notices: string[] = [];
    busy.current = true;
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

      if (message.resume) setNotice("Attaching CV. Waiting for confirmation…");
      const response: ExtensionResponse = await chrome.tabs.sendMessage(scanned.tabId, message, target);
      if (request !== scanRequest.current) return;
      if (response.error || !Array.isArray(response.fields)) {
        setNotice(response.error ?? "Could not read the application fields.");
        return;
      }

      scanned.predictions = message.predictions ?? {};
      sessions.current.set(scanned.tabId, {
        ...scanned, result: { ...response, application, detectedCount: response.fields.length },
        completed: completed || nextAction === "fill",
      });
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
      if (request === scanRequest.current) {
        busy.current = false;
        setAction(null);
        if (pending.current) {
          pending.current = false;
          void scanActiveTab(true);
        }
      }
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
      {profileStatus === "Ready" && tabId !== null && scanStatus === "ready" && (
        <div className="application-suggestions">
          <FactSuggestions activeTabId={tabId} onSaved={() => setAnswerSaved(true)} />
        </div>
      )}
    </PanelShell>
  );
}
