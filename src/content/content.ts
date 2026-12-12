import { detectFormFields } from "./field-detector";

interface ExtensionMessage {
  type: string;
}

const handleMessage = (
  message: ExtensionMessage,
  _sender: chrome.runtime.MessageSender,
  sendResponse: (response: { detectedCount: number }) => void,
): void => {
  if (message.type !== "DETECT_FIELDS") {
    return;
  }

  const fields = detectFormFields();
  console.log("[ApplyEase] Detected fields:", fields);

  sendResponse({
    detectedCount: fields.length,
  });
};

declare global {
  interface Window {
    applyEaseInitialized?: boolean;
  }
}

if (!window.applyEaseInitialized) {
  chrome.runtime.onMessage.addListener(handleMessage);
  window.applyEaseInitialized = true;
}