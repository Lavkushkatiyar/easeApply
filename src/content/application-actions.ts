import type { ExtensionMessage, ExtensionResponse } from "./messages";
import type { DetectedField } from "./field-detector";
import type { Predictions } from "./recognition";
import { getProfile } from "../storage/profile-storage";
import { stopFactCapture } from "./fact-capture";
import { createRepeatableMappings } from "./repeatable-mapper";
import { prepareRepeatableSections } from "./repeatable-autofill";
import { attachResume, detectResumeInputs, type ResumePayload, type ResumeUploadResult } from "./resume-upload";
import { questionGroups } from "./question-groups";
import {
  captureManualAnswers, detectApplicationFields, fillMappedFields, isFilled, mapAnswers, summarizeFields,
} from "./field-review";

let lastReviewedField: DetectedField["element"] | undefined;

export function resetReviewPosition() {
  lastReviewedField = undefined;
}

export const handleFieldReview = async (message: ExtensionMessage): Promise<ExtensionResponse> => {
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

export const handleResumeUpload = async (message: ExtensionMessage): Promise<ExtensionResponse> => {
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

export const focusRemaining = async (predictions?: Predictions): Promise<ExtensionResponse> => {
  const fields = detectApplicationFields();
  const active = lastReviewedField ?? document.activeElement;
  const targets = questionGroups(fields).filter(group => !group.some(field => isFilled(field.element))).map(group => group[0]);
  const previousIndex = targets.findIndex(({ element }) => element === active);
  const ordered = [...targets.slice(previousIndex + 1), ...targets.slice(0, previousIndex + 1)];
  resetReviewPosition();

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

export const handleAutofill = async (message: ExtensionMessage): Promise<ExtensionResponse> => {
  stopFactCapture();

  const profile = await getProfile();
  if (!profile) return { error: "No saved profile found" };

  await prepareRepeatableSections(createRepeatableMappings(profile));
  const fields = detectApplicationFields();
  const mappedFields = await mapAnswers(fields, profile, message.predictions);
  resetReviewPosition();
  const filledCount = await fillMappedFields(fields, mappedFields);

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
