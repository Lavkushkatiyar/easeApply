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

import { autofillFields, hasFieldValue } from "./autofill";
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
  type: "DETECT_FIELDS" | "GET_QUESTIONS" | "REVIEW_FIELDS" | "AUTOFILL_FIELDS";
  predictions?: Predictions;
}

export interface FieldReview {
  recognized: boolean;
  filled: boolean;
}

interface ExtensionResponse {
  detectedCount?: number;
  application?: ApplicationDetails;
  fields?: FieldReview[];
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

const detectApplicationFields = (): DetectedField[] =>
  detectFormFields().filter(({ element, type, isCombobox }) =>
    !["hidden", "submit", "reset", "image"].includes(type) &&
    element.getClientRects().length > 0 &&
    !element.matches(":disabled") &&
    (isCombobox || !element.matches("[readonly]")) &&
    !element.closest('[aria-hidden="true"], [aria-disabled="true"], [inert]'),
  );

const mapAnswers = async (
  fields: DetectedField[],
  profile: Awaited<ReturnType<typeof getProfile>>,
  predictions?: Predictions,
): Promise<MappedField[]> => {
  const profileMapped = profile ? mapFields(fields, profile, predictions) : [];
  const factMapped = await mapSavedFacts(getUnresolvedFields(fields, profileMapped));
  return [...profileMapped, ...factMapped];
};

const summarizeFields = (
  fields: DetectedField[],
  mappedFields: MappedField[],
  justFilled?: Set<DetectedField["element"]>,
): FieldReview[] => {
  const recognized = new Set(mappedFields.map(({ element }) => element));
  return fields.map(({ element }) => ({
    recognized: recognized.has(element),
    filled: Boolean(justFilled?.has(element)) || hasFieldValue(element),
  }));
};

const handleFieldReview = async (predictions?: Predictions): Promise<ExtensionResponse> => {
  const fields = detectApplicationFields();
  const profile = await getProfile();
  const mappedFields = await mapAnswers(fields, profile, predictions);
  return { fields: summarizeFields(fields, mappedFields) };
};

const handleAutofill = async (
  predictions?: Predictions,
): Promise<ExtensionResponse> => {
  stopFactCapture();

  const profile = await getProfile();
  if (!profile) return { error: "No saved profile found" };

  await prepareRepeatableSections(createRepeatableMappings(profile));
  const fields = detectApplicationFields();
  const mappedFields = await mapAnswers(fields, profile, predictions);
  const justFilled = new Set<DetectedField["element"]>();
  const filledCount = await autofillFields(mappedFields, element => justFilled.add(element));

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
    fields: summarizeFields(fields, mappedFields, justFilled),
  };
};

const handleMessage = (
  message: ExtensionMessage,
  _sender: chrome.runtime.MessageSender,
  sendResponse: (response: ExtensionResponse) => void,
): boolean => {
  if (message.type === "DETECT_FIELDS") {
    const fields = detectApplicationFields();

    sendResponse({
      detectedCount: fields.length,
      application: fields.length ? detectApplicationDetails() : undefined,
    });

    return false;
  }

  if (message.type === "GET_QUESTIONS") {
    sendResponse({
      questions: unresolvedQuestions(detectApplicationFields()),
    });

    return false;
  }

  if (message.type === "REVIEW_FIELDS") {
    void handleFieldReview(message.predictions)
      .then(sendResponse)
      .catch(() => sendResponse({ error: "Field scan failed" }));
    return true;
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
