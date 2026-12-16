
import { recognize, type Predictions } from "../content/recognition";
import { predictQuestions } from "./embeddings";
import { useCallback, useEffect, useRef, useState } from "react";
import { FactSuggestions } from "../components/FactSuggestions";
import { getProfile } from "../storage/profile-storage";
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
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [filledCount, setFilledCount] = useState<number | null>(null);
  const [application, setApplication] = useState<ApplicationDetails>();

  const [scanStatus, setScanStatus] = useState<ScanStatus>("scanning");
  const [profileStatus, setProfileStatus] = useState<ProfileStatus>("Checking…");
  const scanRequest = useRef(0);

  const scanActiveTab = useCallback(async (): Promise<void> => {
    const request = ++scanRequest.current;
    setScanStatus("scanning");
    setNotice("");
    setFilledCount(null);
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

  const handleAutofill = async (): Promise<void> => {
    if (busy) return;
    const request = scanRequest.current;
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
        if (request === scanRequest.current) setNotice("Model unavailable. Used exact matches only.");
      }
      const activeTab = await getActiveTab();
      if (request !== scanRequest.current) return;
      if (activeTab?.id !== tabId) {
        setNotice("Tab changed. Return to the application and try again.");
        return;
      }
      const response = await chrome.tabs.sendMessage(
        tabId, { type: "AUTOFILL_FIELDS", predictions }, target,
      );
      if (request !== scanRequest.current) return;
      if (response.error) {
        setNotice(response.error);
        return;
      }
      setDetectedCount(response.detectedCount);
      setFilledCount(response.filledCount);
    } catch {
      if (request === scanRequest.current) setNotice("Could not access this form. Reopen the panel on the form tab.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <PanelShell>
      {scanStatus !== "ready" || detectedCount === 0 ? (
        <IdlePanel
          scanStatus={scanStatus}
          profileStatus={profileStatus}
          onScan={() => { void scanActiveTab(); }}
        />
      ) : (
        <ApplicationPanel
          application={application}
          detectedCount={detectedCount}
          filledCount={filledCount}
          busy={busy}
          notice={notice}
          onStart={() => { void handleAutofill(); }}
        >
          {tabId !== null && <FactSuggestions activeTabId={tabId} />}
        </ApplicationPanel>
      )}
    </PanelShell>
  );
}
