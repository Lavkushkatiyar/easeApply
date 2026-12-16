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
  type: "DETECT_FIELDS" | "GET_QUESTIONS" | "REVIEW_FIELDS" | "AUTOFILL_FIELDS" | "FOCUS_REMAINING";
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
  focused?: boolean;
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

const filledComboboxes = new WeakSet<DetectedField["element"]>();
let lastReviewedField: DetectedField["element"] | undefined;

const isFilled = (element: DetectedField["element"]): boolean =>
  filledComboboxes.has(element) || hasFieldValue(element);

const summarizeFields = (
  fields: DetectedField[],
  mappedFields: MappedField[],
): FieldReview[] => {
  const recognized = new Set(mappedFields.map(({ element }) => element));
  return fields.map(({ element }) => ({
    recognized: recognized.has(element),
    filled: isFilled(element),
  }));
};

const handleFieldReview = async (predictions?: Predictions): Promise<ExtensionResponse> => {
  const fields = detectApplicationFields();
  const profile = await getProfile();
  const mappedFields = await mapAnswers(fields, profile, predictions);
  return { fields: summarizeFields(fields, mappedFields) };
};

const focusRemaining = async (predictions?: Predictions): Promise<ExtensionResponse> => {
  const fields = detectApplicationFields();
  const active = lastReviewedField ?? document.activeElement;
  const previousIndex = fields.findIndex(({ element }) => element === active);
  const ordered = [...fields.slice(previousIndex + 1), ...fields.slice(0, previousIndex + 1)];
  lastReviewedField = undefined;

  for (const { element } of ordered) {
    if (isFilled(element)) continue;
    element.focus({ preventScroll: true });
    if (document.activeElement !== element) continue;
    element.scrollIntoView({ block: "center" });
    lastReviewedField = element;
    break;
  }

  const profile = await getProfile();
  const mappedFields = await mapAnswers(fields, profile, predictions);
  return { fields: summarizeFields(fields, mappedFields), focused: Boolean(lastReviewedField) };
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
  lastReviewedField = undefined;
  const comboboxes = new Set(fields.filter(field => field.isCombobox).map(field => field.element));
  const filledCount = await autofillFields(mappedFields, element => {
    if (comboboxes.has(element) && !hasFieldValue(element)) filledComboboxes.add(element);
  });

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
    fields: summarizeFields(fields, mappedFields),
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

  if (message.type === "FOCUS_REMAINING") {
    void focusRemaining(message.predictions)
      .then(sendResponse)
      .catch(() => sendResponse({ error: "Could not focus a remaining field" }));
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
