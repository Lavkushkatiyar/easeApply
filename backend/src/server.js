import { createApp } from "./app.js";
import { createOpenRouterProvider } from "./openrouter.js";

const model = process.env.OPENROUTER_MODEL?.trim() || "openai/gpt-4o-mini";
const apiKey = process.env.OPENROUTER_API_KEY?.trim();
if (!apiKey) throw new Error("Set OPENROUTER_API_KEY before starting the drafting backend.");

const host = process.env.HOST?.trim() || "127.0.0.1";
const port = Number(process.env.PORT ?? 3001);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("PORT must be between 1 and 65535.");

const app = createApp({ requestDraft: createOpenRouterProvider(apiKey, model) });
app.listen(port, host, () => console.log(`Application drafting API listening on ${host}:${port}`));
