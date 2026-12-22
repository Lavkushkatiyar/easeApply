import { detectApplicationDetails, isWellfoundHostname } from "./application-details";
import type { ExtensionResponse } from "./messages";
import { detectFormFields, type DetectedField } from "./field-detector";
import { mapFields, type MappedField } from "./field-mapper";
import { mapSavedFacts } from "./fact-mapper";
import { getDraftQuestion } from "./fact-question";
import { startFactCapture } from "./fact-capture";
import { questionGroups } from "./question-groups";
import { attachmentRows, detectResumeInputs, resumeState } from "./resume-upload";
import { autofillFields, hasFieldValue } from "./autofill";
import type { Predictions } from "./recognition";
import type { UserProfile } from "../profile/profile.types";

const getUnresolvedFields = (
  fields: DetectedField[],
  mappedFields: MappedField[],
): DetectedField[] => {
  const mappedElements = new Set(mappedFields.map(field => field.element));
  return fields.filter(field => !mappedElements.has(field.element));
};

export const detectApplicationFields = (): DetectedField[] => {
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

// Choice groups are resolved from saved facts, never from profile text.
const supportsProfileMapping = (field: DetectedField) => !["checkbox", "radio"].includes(field.type);

export const mapAnswers = async (
  fields: DetectedField[],
  profile: UserProfile | null,
  predictions?: Predictions,
): Promise<MappedField[]> => {
  const answerFields = questionGroups(fields).filter(group =>
    group[0].type !== "file" && !(group.length > 1 && group.some(field => isFilled(field.element))),
  ).flat();
  const profileMapped = profile ? mapFields(answerFields.filter(supportsProfileMapping), profile, predictions) : [];
  const factMapped = await mapSavedFacts(getUnresolvedFields(answerFields, profileMapped));
  return [...profileMapped, ...factMapped];
};

const filledComboboxes = new WeakSet<DetectedField["element"]>();

export const isFilled = (element: DetectedField["element"]): boolean =>
  element instanceof HTMLInputElement && element.type === "file"
    ? resumeState(element) === "confirmed"
    : filledComboboxes.has(element) || hasFieldValue(element);

const availableResumeInput = (inputs: HTMLInputElement[]): HTMLInputElement | undefined => {
  if (inputs.length !== 1) return;
  const state = resumeState(inputs[0]);
  return state === "empty" || state === "rejected" ? inputs[0] : undefined;
};

// The initial scan skips profile and fact lookups until the user starts review.
export function detectApplication(): ExtensionResponse {
  const fields = detectApplicationFields();
  const inputs = detectResumeInputs(fields);
  return {
    detectedCount: questionGroups(fields).length + attachmentRows(fields).length,
    application: fields.length ? detectApplicationDetails() : undefined,
    resumeDetected: Boolean(availableResumeInput(inputs)),
  };
}

export const summarizeFields = (
  fields: DetectedField[],
  mappedFields: MappedField[],
  resumeAvailable = false,
): ExtensionResponse => {
  const recognized = new Set(mappedFields.map(({ element }) => element));
  const inputs = detectResumeInputs(fields);
  const resumeInput = availableResumeInput(inputs);
  const questions = questionGroups(fields);
  const attachments = attachmentRows(fields);
  const draftCounts = new Map<string, number>();
  if (isWellfoundHostname(document.location?.hostname)) {
    for (const field of fields) {
      const question = getDraftQuestion(field);
      if (question) draftCounts.set(question, (draftCounts.get(question) ?? 0) + 1);
    }
  }
  if (resumeInput && resumeAvailable) recognized.add(resumeInput);
  return {
    detectedCount: questions.length + attachments.length,
    resumeDetected: Boolean(resumeInput),
    resumeConfirmed: attachments.some(row => row.filled) || inputs.some(isFilled),
    fields: questions.map(group => {
      const matched = group.some(({ element }) => recognized.has(element));
      const filled = group.some(({ element }) => isFilled(element));
      const draftQuestion = !matched && !filled ? getDraftQuestion(group[0]) : undefined;
      return {
        recognized: matched,
        filled,
        ...(draftQuestion && { draftQuestion }),
        ...(draftQuestion && draftCounts.get(draftQuestion) === 1 && { draftFillAvailable: true }),
      };
    }).concat(attachments),
  };
};

// Review may be the only action available on an entirely unfamiliar form.
// Resolve controls at the trusted event, before the portal can replace them.
export const captureManualAnswers = (profile: UserProfile, predictions?: Predictions) => {
  startFactCapture(() => {
    const current = detectApplicationFields().filter(({ element, type }) =>
      type !== "file" && !element.matches('[autocomplete~="one-time-code"], [autocomplete*="password"], [autocomplete*="cc-"]'),
    );
    const profileAnswers = mapFields(
      current.filter(supportsProfileMapping), profile, predictions,
    );
    return getUnresolvedFields(current, profileAnswers);
  }, suggestion => {
    void chrome.runtime.sendMessage({ type: "FACT_SUGGESTION", suggestion }).catch(() => undefined);
  });
};

// Some comboboxes clear their search input after accepting a selection.
export function fillMappedFields(fields: DetectedField[], mappedFields: MappedField[]) {
  const comboboxes = new Set(fields.filter(field => field.isCombobox).map(field => field.element));
  return autofillFields(mappedFields, element => {
    if (!(element instanceof HTMLButtonElement) && comboboxes.has(element) && !hasFieldValue(element)) filledComboboxes.add(element);
  });
}
