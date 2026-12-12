import { detectFormFields } from "./field-detector";
import { mapFields } from "./field-mapper";
import { autofillFields } from "./autofill";
import { getProfile } from "../storage/profile-storage"


interface ExtensionMessage {
  type: "DETECT_FIELDS" | "AUTOFILL_FIELDS";
}

interface ExtensionResponse {
  detectedCount?: number;
  filledCount?: number;
  error?: string;
}

const handleMessage = async(
  message: ExtensionMessage,
  _sender: chrome.runtime.MessageSender,
  sendResponse: (response: ExtensionResponse) => void,
): Promise<boolean> => {
  if (message.type === "DETECT_FIELDS") {
    const fields = detectFormFields();

    sendResponse({
      detectedCount: fields.length,
    });

    return false;
  }

if (message.type === "AUTOFILL_FIELDS") {
  try {
    const result = await handleAutofill();
    sendResponse(result);
  } catch (error) {
    sendResponse({ error: "Autofill failed" });
  }
}

  return false;
};


const handleAutofill = async (): Promise<ExtensionResponse> => {
  const profile = await getProfile();

  if (!profile) {
    return { error: "No saved profile found" };
  }

  const fields = detectFormFields();
  const mappedFields = mapFields(fields, profile);
  const filledCount = autofillFields(mappedFields);

  return {
    detectedCount: fields.length,
    filledCount,
  };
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