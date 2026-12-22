import type { ApplicationDraftProvider } from "./application-draft";

export const createDraftProvider = (
  endpoint: string,
  accessToken: string,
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
        headers: {
          "Content-Type": "application/json",
          ...(accessToken && { Authorization: `Bearer ${accessToken}` }),
        },
        credentials: "omit",
        redirect: "error",
        signal: AbortSignal.any([signal, AbortSignal.timeout(35_000)]),
        body: JSON.stringify(input),
      });

      if (response.status === 401) throw new Error("Enter a valid draft access token.");
      if (response.status === 429) throw new Error("The draft service is rate-limited. Try again later.");
      if (response.status === 400 && input.applicant) throw new Error("The draft service rejected the profile context. Check that profile drafting is enabled.");
      if (!response.ok) throw new Error("The draft service could not generate an answer.");

      return response.json();
    },
  };
}
