# Development checks

Use the latest Node 22 release. If you use nvm, run `nvm install` and `nvm use` from the repository root.

```sh
npm ci
npm run hooks:install
```

The install command configures the tracked pre-commit hook for this clone. The hook applies Oxlint's automatic fixes to staged JavaScript and TypeScript files and stages the fixes for you. It then checks staged whitespace and runs type checking and unit tests. Fix any lint errors that Oxlint reports as requiring manual changes.

Run `npm run lint:fix` to apply fixes across the project or `npm run check` to run the full checks without editing files.

GitHub Actions runs on pushes and pull requests. It installs locked dependencies, runs `npm run check`, and bundles the extension with `npm run build:bundle`.

Run `npm run build` to package the extension with MiniLM assets, or `npm run test:model` to run the model integration test. Both commands can fetch the model on the first run.

## Trace an Autofill click

Start with the side panel in its own DevTools window. On the application tab, open DevTools and select the ApplyEase content script to inspect the page side. The two contexts communicate through Chrome messages. Use the message names below to find both ends.

1. [Popup](../src/popup/popup.tsx) renders the current screen. Follow the Autofill button to `handleAction("fill")` in [useApplicationSession](../src/popup/useApplicationSession.ts). Check the tab ID and document ID if an action seems to disappear after navigation.
2. [prepareRequest](../src/popup/application-request.ts) requests `GET_QUESTIONS`, runs recognition for eligible labels, and loads the CV if needed. Inspect the message type and prediction keys. Avoid logging résumé contents or personal answers.
3. [handleMessage](../src/content/content.ts) routes `AUTOFILL_FIELDS` to [handleAutofill](../src/content/application-actions.ts). [Message types](../src/content/messages.ts) describe the request and response.
4. [Field review](../src/content/field-review.ts) filters the controls, maps profile values first and checks saved facts for unanswered fields. Compare the detected fields with the mapped fields to locate a missed match.
5. [Autofill](../src/content/autofill.ts) writes values to controls. Back in the action handler, `summarizeFields` reports what the form retained. The panel uses these rows for its count.

## Where to look by symptom

| Symptom | First place to check |
| --- | --- |
| Profile setup opens unexpectedly | [useProfileStatus](../src/popup/useProfileStatus.ts) checks first name, last name and email. |
| Stale fields after Next or Back | [Form changes](../src/content/form-changes.ts) sends `FORM_CHANGED`. A new step invalidates the session. An ordinary tab switch can reuse the same document. During a fill, same-step updates wait for the action to finish. |
| Incorrect education or job dates | [Date controls](../src/content/date-controls.ts) identifies the date part. [Repeatable mapper](../src/content/repeatable-mapper.ts) chooses the profile entry. |
| Missing “Remember this answer?” | [Fact capture](../src/content/fact-capture.ts) listens for trusted user events. [Fact questions](../src/content/fact-question.ts) supplies labels and exclusions shared with [fact replay](../src/content/fact-mapper.ts). |
| CV detected but still pending | [Résumé client](../src/popup/resume-client.ts) reads the saved file. [Upload](../src/content/resume-upload.ts) checks Workday's filename and success marker on the same item. |
| Incorrect profile after PDF import | [PDF preview](../src/profile/components/PdfPreview.tsx) extracts text. [Parser](../src/parser/resume-parser.ts) separates sections and calls the skills, education and experience extractors. [Profile import](../src/profile/importResume.ts) converts their output into editable fields. |

## Browser regression check

Run `npm run build` first. With `playwright-core` available to Node and Brave installed, run `node tests/portal.cjs`. Set `BROWSER_PATH` to override the default Brave executable. The test loads the unpacked extension in a disposable profile and serves synthetic forms at `apply.test`. It covers tab switching, step changes, dates, choices and CV confirmation.
