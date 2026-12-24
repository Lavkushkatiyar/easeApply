import type { ExtensionMessage, ExtensionResponse } from "./messages";
import type { DetectedField } from "./field-detector";
import type { Predictions } from "./recognition";
import { getProfile } from "../storage/profile-storage";
import { stopFactCapture } from "./fact-capture";
import { createRepeatableMappings } from "./repeatable-mapper";
import { prepareRepeatableSections } from "./repeatable-autofill";
import { attachResume, detectResumeInputs, type ResumePayload, type ResumeUploadResult } from "./resume-upload";
import { questionGroups } from "./question-groups";
import { detectApplicationDetails, isWellfoundHostname, readJobDetailsFromHeader } from "./application-details";
import { getDraftQuestion } from "./fact-question";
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
  return {
    ...summarizeFields(fields, mappedFields, message.resumeAvailable),
    application: fields.length ? detectApplicationDetails() : undefined,
  };
};

export async function handleDraftFill(message: ExtensionMessage): Promise<ExtensionResponse> {
  if (!isWellfoundHostname(document.location.hostname)) return { error: "Draft filling is available on Wellfound." };

  const draft = message.draft;
  const answer = draft?.answer.replace(/\r\n?/g, "\n").trim();
  if (!draft || !answer) return { error: "Enter an answer before filling the field." };

  const profile = await getProfile();
  const mappedFields = await mapAnswers(detectApplicationFields(), profile, message.predictions);
  const fields = detectApplicationFields();
  const matchingFields = fields.filter(field => getDraftQuestion(field) === draft.question);
  const [target] = matchingFields;
  if (matchingFields.length !== 1 || !(target.element instanceof HTMLTextAreaElement)) {
    return { error: "Could not find a unique Wellfound question for this draft." };
  }
  if (isFilled(target.element)) return { error: "The Wellfound question already has an answer." };
  if (target.element.maxLength >= 0 && answer.length > target.element.maxLength) {
    return { error: `This Wellfound answer must be ${target.element.maxLength} characters or fewer.` };
  }

  const application = readJobDetailsFromHeader(document) ?? detectApplicationDetails();
  if (application?.company !== draft.application.company || application?.title !== draft.application.title) {
    return { error: "The Wellfound application changed. Open the original job or generate a new draft." };
  }
  const filledCount = await fillMappedFields(fields, [{ element: target.element, value: answer }]);
  if (!filledCount) return { error: "Wellfound could not insert the draft. Check that the question is still open and empty." };

  return { ...summarizeFields(detectApplicationFields(), mappedFields, message.resumeAvailable), filledCount };
}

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

  const mappings = createRepeatableMappings(profile);

  console.debug("[ApplyEase] Required records:", {
    experience: mappings.experience.length,
    education: mappings.education.length,
  });

  const results = await prepareRepeatableSections(mappings);

  console.table(results);
  const fields = detectApplicationFields();
  const mappedFields = await mapAnswers(fields, profile, message.predictions);
  resetReviewPosition();
  const filledCount = await fillMappedFields(fields, mappedFields);

  const resumeResult = message.resume && detectResumeInputs(fields).length
    ? await attachApplicationResume(message.resume, fields)
    : undefined;

  captureManualAnswers(profile, message.predictions);

  const currentFields = detectApplicationFields();
  return {
    ...summarizeFields(currentFields, mappedFields, Boolean(message.resume)),
    application: currentFields.length ? detectApplicationDetails() : undefined,
    filledCount: filledCount + Number(Boolean(resumeResult?.resumeAttached)),
    resumeAttached: resumeResult?.resumeAttached,
    resumeError: resumeResult?.error,
  };
};
