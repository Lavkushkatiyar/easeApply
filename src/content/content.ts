import { focusRemaining, handleAutofill, handleDraftFill, handleFieldReview, handleResumeUpload, resetReviewPosition } from "./application-actions";
import { unresolvedQuestions } from "./field-mapper";
import { detectApplication, detectApplicationFields } from "./field-review";
import { observeFormChanges } from "./form-changes";
import type { ExtensionMessage, ExtensionResponse } from "./messages";

declare global {
  interface Window {
    applyEaseInitialized?: boolean;
  }
}

const handleMessage = (
  message: ExtensionMessage,
  _sender: chrome.runtime.MessageSender,
  sendResponse: (response: ExtensionResponse) => void,
): boolean => {
  // Returning true keeps Chrome's response channel open for asynchronous work.
  const reply = (result: Promise<ExtensionResponse>, error: string) => {
    void result.then(sendResponse).catch(() => sendResponse({ error }));
    return true;
  };

  switch (message.type) {
    case "DETECT_FIELDS":
      sendResponse(detectApplication());
      return false;
    case "GET_QUESTIONS":
      sendResponse({ questions: unresolvedQuestions(detectApplicationFields()) });
      return false;
    case "REVIEW_FIELDS":
      return reply(handleFieldReview(message), "Field scan failed");
    case "FOCUS_REMAINING":
      return reply(focusRemaining(message.predictions), "Could not focus a remaining field");
    case "UPLOAD_RESUME":
      return reply(handleResumeUpload(message), "Resume attachment failed.");
    case "AUTOFILL_FIELDS":
      return reply(handleAutofill(message), "Autofill failed");
    case "FILL_DRAFT":
      return reply(handleDraftFill(message), "Could not fill the Wellfound draft.");
    default:
      return false;
  }
};

if (!window.applyEaseInitialized) {
  chrome.runtime.onMessage.addListener(handleMessage);
  observeFormChanges(newStep => {
    if (newStep) resetReviewPosition();
    void chrome.runtime.sendMessage({ type: "FORM_CHANGED", newStep }).catch(() => undefined);
  });
  window.applyEaseInitialized = true;
}
