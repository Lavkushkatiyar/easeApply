import { recognize, type Predictions } from "../content/recognition";
import type { DraftFillRequest, ExtensionMessage } from "../content/messages";
import { getResume } from "../storage/resume-storage";
import { predictQuestions } from "./embeddings";
import { getResumePayload } from "./resume-client";
import type { PanelAction } from "./DetectedFieldsPanel";

export interface ApplicationTarget {
  tabId: number;
  documentId: string;
  predictions: Predictions;
}

const types: Record<PanelAction, ExtensionMessage["type"]> = {
  review: "REVIEW_FIELDS",
  fill: "AUTOFILL_FIELDS",
  attach: "UPLOAD_RESUME",
  focus: "FOCUS_REMAINING",
  fillDraft: "FILL_DRAFT",
};

export async function prepareRequest(nextAction: PanelAction, scanned: ApplicationTarget, resumeDetected: boolean, draft?: DraftFillRequest) {
  const notices: string[] = [];
  const target = { documentId: scanned.documentId };
  const message: ExtensionMessage = { type: types[nextAction], predictions: scanned.predictions };
  if (nextAction === "fillDraft") message.draft = draft;

  if (nextAction === "review" || nextAction === "fill") {
    const { questions } = await chrome.tabs.sendMessage(scanned.tabId, { type: "GET_QUESTIONS" }, target);
    try {
      message.predictions = await recognize(questions, predictQuestions);
    } catch (error) {
      console.warn("MiniLM unavailable", error);
      message.predictions = {};
      notices.push("Model unavailable. Used exact matches only.");
    }
  }

  try {
    if (nextAction === "review" || (nextAction === "fillDraft" && resumeDetected)) message.resumeAvailable = Boolean(await getResume());
    if (nextAction === "attach" || (nextAction === "fill" && resumeDetected)) {
      message.resume = await getResumePayload();
      if (!message.resume) notices.push("No saved CV found. Add one in your profile.");
    }
  } catch {
    notices.push("Could not read the saved CV.");
  }

  return { message, notices };
}
