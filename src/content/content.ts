import { detectFormFields } from "./field-detector";
import type { Predictions } from "./recognition";
import { mapFields, unresolvedQuestions } from "./field-mapper";
import { autofillFields } from "./autofill";
import { getProfile } from "../storage/profile-storage";
import { createRepeatableMappings } from "./repeatable-mapper";
import { prepareRepeatableSections } from "./repeatable-autofill";
import { stopFactCapture, startFactCapture } from "./fact-capture";
declare global {
  interface Window {
    applyEaseInitialized?: boolean;
  }
}
interface ExtensionMessage {
  type: "DETECT_FIELDS" | "GET_QUESTIONS" | "AUTOFILL_FIELDS";
  predictions?: Predictions;
}

interface ExtensionResponse {
  detectedCount?: number;
  filledCount?: number;
  questions?: string[];
  error?: string;
}



const handleMessage = (
  message: ExtensionMessage,
  _sender: chrome.runtime.MessageSender,
  sendResponse: (response: ExtensionResponse) => void,
): boolean => {
  if (message.type === "DETECT_FIELDS") {
    const fields = detectFormFields();

    sendResponse({
      detectedCount: fields.length,
    });

    return false;
  }

  if (message.type === "GET_QUESTIONS") {
    sendResponse({ questions: unresolvedQuestions(detectFormFields()) });
    return false;
  }

  if (message.type !== "AUTOFILL_FIELDS") return false;
  void handleAutofill(message.predictions)
    .then(sendResponse)
    .catch(() => sendResponse({ error: "Autofill failed" }));
  return true;
};


if (!window.applyEaseInitialized) {
  chrome.runtime.onMessage.addListener(handleMessage);
  window.applyEaseInitialized = true;
}
const handleAutofill = async (predictions?: Predictions): Promise<ExtensionResponse> => {
  const profile = await getProfile();

  if (!profile) {
    return { error: "No saved profile found" };
  }
  const mappings = createRepeatableMappings(profile);

  const results = await prepareRepeatableSections(mappings);

  console.table(results);
  await prepareRepeatableSections(
    createRepeatableMappings(profile),
  );
  const fields = detectFormFields();
  const mappedFields = mapFields(fields, profile, predictions);

  stopFactCapture();
  const filledCount = await autofillFields(mappedFields);
  const mappedElements = new Set(
    mappedFields.map((field) => field.element),
  );

  const unresolvedFields = fields.filter(
    (field) => !mappedElements.has(field.element),
  );

  startFactCapture(unresolvedFields, (suggestion) => {
    void chrome.runtime.sendMessage({
      type: "FACT_SUGGESTION",
      suggestion,
    }).catch(() => undefined);
  });

  return {
    detectedCount: fields.length,
    filledCount,
  };
};
