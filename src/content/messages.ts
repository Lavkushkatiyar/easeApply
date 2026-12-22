import type { ApplicationDetails } from "./application-details";
import type { Predictions } from "./recognition";
import type { ResumePayload } from "./resume-upload";

export interface DraftFillRequest {
  application: ApplicationDetails;
  question: string;
  answer: string;
}

export interface ExtensionMessage {
  type: "DETECT_FIELDS" | "GET_QUESTIONS" | "REVIEW_FIELDS" | "AUTOFILL_FIELDS" | "FOCUS_REMAINING" | "UPLOAD_RESUME" | "FILL_DRAFT";
  predictions?: Predictions;
  resume?: ResumePayload;
  resumeAvailable?: boolean;
  draft?: DraftFillRequest;
}

export interface FieldReview {
  recognized: boolean;
  filled: boolean;
  draftQuestion?: string;
  draftFillAvailable?: boolean;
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
