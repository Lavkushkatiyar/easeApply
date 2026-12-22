import express from "express";
import { draftRequestSchema } from "./contracts.js";
import { DraftProviderError } from "./openrouter.js";

export const createApp = ({ requestDraft }) => {
  const app = express();
  app.disable("x-powered-by");
  app.post("/api/application-drafts", express.json({ limit: "16kb" }), async (req, res) => {
    console.info("Received draft request:", req.method, req.path);
    res.set("Cache-Control", "no-store");
    if (!req.is("application/json")) return res.status(415).json({ error: "Use application/json." });

    const input = draftRequestSchema.safeParse(req.body);
    if (!input.success) {
      const fields = [...new Set(input.error.issues.map(issue => issue.path.join(".")).filter(Boolean))];
      return res.status(400).json({
        code: "INVALID_DRAFT_REQUEST",
        error: "Check the job details and question.",
        fields,
      });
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
};
