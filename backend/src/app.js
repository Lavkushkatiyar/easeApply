import { timingSafeEqual } from "node:crypto";
import express from "express";
import { draftRequestSchema } from "./contracts.js";
import { DraftProviderError } from "./openrouter.js";

export function createApp({ requestDraft, accessToken }) {
  const app = express();
  app.disable("x-powered-by");
  const expectedAuthorization = accessToken ? Buffer.from(`Bearer ${accessToken}`) : undefined;

  app.post("/api/application-drafts", (req, res, next) => {
    res.set("Cache-Control", "no-store");
    if (!expectedAuthorization) return next();

    const authorization = Buffer.from(req.get("Authorization") ?? "");
    if (authorization.length !== expectedAuthorization.length || !timingSafeEqual(authorization, expectedAuthorization)) {
      return res.status(401).set("WWW-Authenticate", "Bearer").json({ error: "A valid draft access token is required." });
    }
    return next();
  }, express.json({ limit: "16kb" }), async (req, res) => {
    if (!req.is("application/json")) return res.status(415).json({ error: "Use application/json." });

    const input = draftRequestSchema.safeParse(req.body);
    if (!input.success) {
      return res.status(400).json({ error: "Supply the public job title, company, question, and optional company summary." });
    }

    return res.json(await requestDraft(input.data));
  });

  app.use((_req, res) => res.status(404).json({ error: "Route not found." }));
  app.use((error, _req, res, _next) => {
    if (error.type === "entity.parse.failed") return res.status(400).json({ error: "Invalid JSON request body." });
    if (error.type === "entity.too.large") return res.status(413).json({ error: "Request body is too large." });
    if (error.status === 415) return res.status(415).json({ error: "Unsupported request encoding." });
    if (error instanceof DraftProviderError) return res.status(error.status).json({ error: error.message });
    return res.status(500).json({ error: "Unable to generate a draft." });
  });

  return app;
}
