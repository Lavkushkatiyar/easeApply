import { createApp } from "./app.js";
import { createOpenRouterProvider } from "./openrouter.js";

const configuredModel = process.env.OPENROUTER_MODEL?.trim();
const model = configuredModel || "openai/gpt-4o-mini";
const apiKey = process.env.OPENROUTER_API_KEY?.trim();
if (!apiKey) throw new Error("Set OPENROUTER_API_KEY before starting the drafting backend.");

const allowApplicantContext = process.env.ALLOW_APPLICANT_CONTEXT === "true";
if (allowApplicantContext && (!configuredModel?.includes("/") || model.endsWith(":free") || model.startsWith("openrouter/"))) {
  throw new Error("Applicant context requires an explicit non-free OpenRouter model that supports private routing.");
}

const accessToken = process.env.DRAFT_API_TOKEN?.trim();
const host = accessToken ? "0.0.0.0" : "127.0.0.1";
const port = Number(process.env.PORT ?? 3001);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("PORT must be between 1 and 65535.");

const app = createApp({ requestDraft: createOpenRouterProvider(apiKey, model), accessToken, allowApplicantContext });
app.listen(port, host, () => console.log(`Application drafting API listening on ${host}:${port}`));
