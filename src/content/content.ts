import { questionGroups } from "./question-groups";
import { observeFormChanges } from "./form-changes";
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
import { attachmentRows, attachResume, detectResumeInputs, resumeState, type ResumePayload, type ResumeUploadResult } from "./resume-upload";

declare global {
  interface Window {
    applyEaseInitialized?: boolean;
  }
}

export interface ExtensionMessage {
  type: "DETECT_FIELDS" | "GET_QUESTIONS" | "REVIEW_FIELDS" | "AUTOFILL_FIELDS" | "FOCUS_REMAINING" | "UPLOAD_RESUME";
  predictions?: Predictions;
  resume?: ResumePayload;
  resumeAvailable?: boolean;
}

export interface FieldReview {
  recognized: boolean;
  filled: boolean;
}

export interface ExtensionResponse {
  detectedCount?: number;
  application?: ApplicationDetails;
  fields?: FieldReview[];
  filledCount?: number;
  focused?: boolean;
  resumeDetected?: boolean;
  resumeAttached?: boolean;
  resumeConfirmed?: boolean;
  resumeError?: string;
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

const detectApplicationFields = (): DetectedField[] => {
  const fields = detectFormFields();
  const resumeInputs = new Set<Element>(detectResumeInputs(fields));
  return fields.filter(({ element, type, isCombobox }) =>
    !["password", "hidden", "submit", "reset", "image"].includes(type) &&
    (element.getClientRects().length > 0 || resumeInputs.has(element)) &&
    !element.matches(":disabled") &&
    (isCombobox || !element.matches("[readonly]")) &&
    !element.closest('[aria-disabled="true"], [inert]') &&
    (!element.closest('[aria-hidden="true"]') || resumeInputs.has(element)),
  );
};

const mapAnswers = async (
  fields: DetectedField[],
  profile: Awaited<ReturnType<typeof getProfile>>,
  predictions?: Predictions,
): Promise<MappedField[]> => {
  const answerFields = questionGroups(fields).filter(group =>
    group[0].type !== "file" && !(group.length > 1 && group.some(field => isFilled(field.element))),
  ).flat();
  const profileMapped = profile ? mapFields(answerFields.filter(field => !["checkbox", "radio"].includes(field.type)), profile, predictions) : [];
  const factMapped = await mapSavedFacts(getUnresolvedFields(answerFields, profileMapped));
  return [...profileMapped, ...factMapped];
};

const filledComboboxes = new WeakSet<DetectedField["element"]>();
let lastReviewedField: DetectedField["element"] | undefined;

const isFilled = (element: DetectedField["element"]): boolean =>
  element instanceof HTMLInputElement && element.type === "file"
    ? resumeState(element) === "confirmed"
    : filledComboboxes.has(element) || hasFieldValue(element);

const availableResumeInput = (fields: DetectedField[]): HTMLInputElement | undefined => {
  const inputs = detectResumeInputs(fields);
  if (inputs.length !== 1) return;
  const state = resumeState(inputs[0]);
  return state === "empty" || state === "rejected" ? inputs[0] : undefined;
};

const summarizeFields = (
  fields: DetectedField[],
  mappedFields: MappedField[],
  resumeAvailable = false,
): ExtensionResponse => {
  const recognized = new Set(mappedFields.map(({ element }) => element));
  const resumeInput = availableResumeInput(fields);
  const questions = questionGroups(fields);
  const attachments = attachmentRows(fields);
  if (resumeInput && resumeAvailable) recognized.add(resumeInput);
  return {
    detectedCount: questions.length + attachments.length,
    resumeDetected: Boolean(resumeInput),
    resumeConfirmed: attachments.some(row => row.filled) || detectResumeInputs(fields).some(isFilled),
    fields: questions.map(group => ({
      recognized: group.some(({ element }) => recognized.has(element)),
      filled: group.some(({ element }) => isFilled(element)),
    })).concat(attachments),
  };
};

// Review may be the only action available on an entirely unfamiliar form.
// Resolve controls at the trusted event, before the portal can replace them.
const captureManualAnswers = (profile: NonNullable<Awaited<ReturnType<typeof getProfile>>>, predictions?: Predictions) => {
  startFactCapture(() => {
    const current = detectApplicationFields().filter(({ element, type }) =>
      type !== "file" && !element.matches('[autocomplete~="one-time-code"], [autocomplete*="password"], [autocomplete*="cc-"]'),
    );
    const profileAnswers = mapFields(
      current.filter(field => !["checkbox", "radio"].includes(field.type)), profile, predictions,
    );
    return getUnresolvedFields(current, profileAnswers);
  }, suggestion => {
    void chrome.runtime.sendMessage({ type: "FACT_SUGGESTION", suggestion }).catch(() => undefined);
  });
};

const handleFieldReview = async (message: ExtensionMessage): Promise<ExtensionResponse> => {
  const fields = detectApplicationFields();
  const profile = await getProfile();
  const mappedFields = await mapAnswers(fields, profile, message.predictions);
  if (profile) captureManualAnswers(profile, message.predictions);
  return summarizeFields(fields, mappedFields, message.resumeAvailable);
};

const attachApplicationResume = async (
  resume: ResumePayload,
  fields: DetectedField[],
): Promise<ResumeUploadResult> => {
  try {
    return await attachResume(resume, fields);
  } catch {
    return { resumeAttached: false, error: "Resume attachment failed." };
  }
};

const handleResumeUpload = async (message: ExtensionMessage): Promise<ExtensionResponse> => {
  if (!message.resume) return { error: "No saved resume found." };

  const result = await attachApplicationResume(message.resume, detectApplicationFields());
  const fields = detectApplicationFields();
  const profile = await getProfile();
  const mappedFields = await mapAnswers(fields, profile, message.predictions);
  return {
    ...summarizeFields(fields, mappedFields, true),
    resumeAttached: result.resumeAttached,
    resumeError: result.error,
  };
};

const focusRemaining = async (predictions?: Predictions): Promise<ExtensionResponse> => {
  const fields = detectApplicationFields();
  const active = lastReviewedField ?? document.activeElement;
  const targets = questionGroups(fields).filter(group => !group.some(field => isFilled(field.element))).map(group => group[0]);
  const previousIndex = targets.findIndex(({ element }) => element === active);
  const ordered = [...targets.slice(previousIndex + 1), ...targets.slice(0, previousIndex + 1)];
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
  return { ...summarizeFields(fields, mappedFields), focused: Boolean(lastReviewedField) };
};

const handleAutofill = async (message: ExtensionMessage): Promise<ExtensionResponse> => {
  stopFactCapture();

  const profile = await getProfile();
  if (!profile) return { error: "No saved profile found" };

  await prepareRepeatableSections(createRepeatableMappings(profile));
  const fields = detectApplicationFields();
  const mappedFields = await mapAnswers(fields, profile, message.predictions);
  lastReviewedField = undefined;
  const comboboxes = new Set(fields.filter(field => field.isCombobox).map(field => field.element));
  const filledCount = await autofillFields(mappedFields, element => {
    if (!(element instanceof HTMLButtonElement) && comboboxes.has(element) && !hasFieldValue(element)) filledComboboxes.add(element);
  });

  const resumeResult = message.resume && detectResumeInputs(fields).length
    ? await attachApplicationResume(message.resume, fields)
    : undefined;

  captureManualAnswers(profile, message.predictions);

  return {
    ...summarizeFields(resumeResult ? detectApplicationFields() : fields, mappedFields, Boolean(message.resume)),
    filledCount: filledCount + Number(Boolean(resumeResult?.resumeAttached)),
    resumeAttached: resumeResult?.resumeAttached,
    resumeError: resumeResult?.error,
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
      detectedCount: questionGroups(fields).length + attachmentRows(fields).length,
      application: fields.length ? detectApplicationDetails() : undefined,
      resumeDetected: Boolean(availableResumeInput(fields)),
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
    void handleFieldReview(message)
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

  if (message.type === "UPLOAD_RESUME") {
    void handleResumeUpload(message)
      .then(sendResponse)
      .catch(() => sendResponse({ error: "Resume attachment failed." }));
    return true;
  }

  if (message.type !== "AUTOFILL_FIELDS") {
    return false;
  }

  void handleAutofill(message)
    .then(sendResponse)
    .catch(() => sendResponse({ error: "Autofill failed" }));

  return true;
};

if (!window.applyEaseInitialized) {
  chrome.runtime.onMessage.addListener(handleMessage);
  observeFormChanges(newStep => {
    if (newStep) lastReviewedField = undefined;
    void chrome.runtime.sendMessage({ type: "FORM_CHANGED", newStep }).catch(() => undefined);
  });
  window.applyEaseInitialized = true;
}
