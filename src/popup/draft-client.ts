import type { ApplicationDraftProvider } from "./application-draft";

export const createDraftProvider = (
  endpoint: string,
  signal: AbortSignal,
  fetchRequest = fetch,
): ApplicationDraftProvider => {
  const url = new URL(endpoint);
  const isLocal = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (url.protocol !== "https:" && !(isLocal && url.protocol === "http:")) {
    throw new Error("The draft service needs an HTTPS URL or a local development URL.");
  }

  return {
    async callDraftTool(input) {
      const response = await fetchRequest(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "omit",
        redirect: "error",
        signal: AbortSignal.any([signal, AbortSignal.timeout(35_000)]),
        body: JSON.stringify(input),
      });

      if (response.status === 429) throw new Error("The draft service is rate-limited. Try again later.");
      if (response.status === 400) {
        const problem = await response.json().catch(() => null);
        if (problem?.code === "INVALID_DRAFT_REQUEST" && Array.isArray(problem.fields)) {
          const fields = problem.fields.filter((field: unknown) => typeof field === "string");
          if (fields.length) throw new Error(`The draft service rejected these fields: ${fields.join(", ")}.`);
        }
        throw new Error("The draft service rejected the request. Review the job details and question.");
      }
      if (!response.ok) throw new Error("The draft service could not generate an answer.");

      return response.json();
    },
  };
}
