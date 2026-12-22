import { useCallback, useEffect, useRef, useState } from "react";
import type { DraftFillRequest, ExtensionResponse } from "../content/messages";
import { getResume } from "../storage/resume-storage";
import { prepareRequest, type ApplicationTarget } from "./application-request";
import type { PanelAction } from "./DetectedFieldsPanel";
import type { ScanStatus } from "./IdlePanel";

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

interface ApplicationSession extends ApplicationTarget {
  result: ExtensionResponse;
  completed: boolean;
}

export function useApplicationSession() {
  const [current, setCurrent] = useState<ApplicationSession>();
  const [action, setAction] = useState<PanelAction | null>(null);
  const [answerSaved, setAnswerSaved] = useState(false);
  const [notice, setNotice] = useState("");
  const [scanStatus, setScanStatus] = useState<ScanStatus>("scanning");

  // A tab may navigate while recognition or upload is still running.
  // Only the latest request can update the panel.
  const scanRequest = useRef(0);
  const sessions = useRef(new Map<number, ApplicationSession>());
  const active = useRef<number | undefined>(undefined);
  const busy = useRef(false);
  const pending = useRef(false);

  const showSession = useCallback((session: ApplicationSession) => {
    sessions.current.set(session.tabId, session);
    setCurrent(session);
  }, []);

  const scanActiveTab = useCallback(async (refresh = false): Promise<void> => {
    const request = ++scanRequest.current;
    if (!refresh) {
      setScanStatus("scanning");
      setNotice("");
      setAnswerSaved(false);
      setAction(null);
      busy.current = false;
      pending.current = false;
      setCurrent(undefined);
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
      showSession({ tabId: tab.id, ...target, predictions, result: response, completed: session?.completed ?? false });
      setScanStatus("ready");
    } catch {
      if (request === scanRequest.current) setScanStatus("unavailable");
    }
  }, [showSession]);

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

  const handleAction = async (nextAction: PanelAction, draft?: DraftFillRequest): Promise<void> => {
    const scanned = current;
    if (busy.current || !scanned || scanStatus !== "ready") return;

    const request = ++scanRequest.current;
    const target = { documentId: scanned.documentId };
    busy.current = true;
    setAction(nextAction);
    setNotice("");

    try {
      const { message, notices } = await prepareRequest(nextAction, scanned, Boolean(scanned.result.resumeDetected), draft);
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

      showSession({
        ...scanned,
        predictions: message.predictions ?? {},
        result: {
          ...response,
          application: nextAction === "review" ? response.application : scanned.result.application,
          detectedCount: response.fields.length,
        },
        completed: scanned.completed || nextAction === "fill",
      });

      if (response.resumeError) notices.push(response.resumeError);
      if (response.resumeAttached) notices.push("CV attached.");
      if (response.focused) notices.push("Moved to the next empty field on the application.");
      if (nextAction === "fillDraft" && response.filledCount) notices.push("Draft inserted. Review it on Wellfound.");
      setNotice(notices.join(" "));

      if (nextAction === "fill") setAnswerSaved(false);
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

  return { current, scanStatus, action, notice, answerSaved, setAnswerSaved, scanActiveTab, handleAction };
}
