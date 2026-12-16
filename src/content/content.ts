import {
  detectFormFields,
  type DetectedField,
} from "./field-detector";

import { detectApplicationDetails, type ApplicationDetails } from "./application-details";
import type { Predictions } from "./recognition";

import {
  mapFields,
  unresolvedQuestions,
  type MappedField,
} from "./field-mapper";

import { autofillFields } from "./autofill";
import { getProfile } from "../storage/profile-storage";
import { createRepeatableMappings } from "./repeatable-mapper";
import { prepareRepeatableSections } from "./repeatable-autofill";
import { stopFactCapture, startFactCapture } from "./fact-capture";
import { mapSavedFacts } from "./fact-mapper";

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
  application?: ApplicationDetails;
  filledCount?: number;
  questions?: string[];
  error?: string;
}

const getUnresolvedFields = (
  fields: DetectedField[],
  mappedFields: MappedField[],
): DetectedField[] => {
  const mappedElements = new Set(
    mappedFields.map((field) => field.element),
  );

  return fields.filter(
    (field) => !mappedElements.has(field.element),
  );
};

const handleAutofill = async (
  predictions?: Predictions,
): Promise<ExtensionResponse> => {
  stopFactCapture();

  const profile = await getProfile();

  if (!profile) {
    return { error: "No saved profile found" };
  }

  const mappings = createRepeatableMappings(profile);

  await prepareRepeatableSections(mappings);

  const fields = detectFormFields();

  const profileMappedFields = mapFields(
    fields,
    profile,
    predictions,
  );

  const factMappedFields = await mapSavedFacts(
    getUnresolvedFields(fields, profileMappedFields),
  );

  const mappedFields = [
    ...profileMappedFields,
    ...factMappedFields,
  ];

  const filledCount = await autofillFields(mappedFields);

  const unresolvedFields = getUnresolvedFields(
    fields,
    mappedFields,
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

const handleMessage = (
  message: ExtensionMessage,
  _sender: chrome.runtime.MessageSender,
  sendResponse: (response: ExtensionResponse) => void,
): boolean => {
  if (message.type === "DETECT_FIELDS") {
    const fields = detectFormFields();

    sendResponse({
      detectedCount: fields.length,
      application: fields.length ? detectApplicationDetails() : undefined,
    });

    return false;
  }

  if (message.type === "GET_QUESTIONS") {
    sendResponse({
      questions: unresolvedQuestions(detectFormFields()),
    });

    return false;
  }

  if (message.type !== "AUTOFILL_FIELDS") {
    return false;
  }

  void handleAutofill(message.predictions)
    .then(sendResponse)
    .catch(() => sendResponse({ error: "Autofill failed" }));

  return true;
};

if (!window.applyEaseInitialized) {
  chrome.runtime.onMessage.addListener(handleMessage);
  window.applyEaseInitialized = true;
}