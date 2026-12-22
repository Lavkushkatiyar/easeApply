# Application drafting API

This standalone Express service uses Node.js 22.9 or later. It exposes one route, `POST /api/application-drafts`, and calls the configured `OPENROUTER_MODEL`. The environment template selects `nvidia/nemotron-3.5-super-vl:free`. The request and draft are validated with Zod.

## Run locally

From this directory, run `npm ci` and copy `.env.example` to `.env`. Set `OPENROUTER_API_KEY` in `.env`, then run `npm start`. The server listens on `127.0.0.1:3001` by default.

```bash
curl --fail-with-body http://127.0.0.1:3001/api/application-drafts \
  -H 'Content-Type: application/json' \
  --data '{"application":{"title":"Backend Intern","company":"Example Company"},"question":"What interests you about working for this company?","companySummary":"It builds hospital operations software."}'
```

The endpoint returns `{ "answer": "..." }`. `companySummary` and `roleSummary` are optional public excerpts. The app uses their details to give the draft a specific reason for applying. [NVIDIA's free endpoint](https://openrouter.ai/nvidia/nemotron-3.5-super-vl:free) asks callers to keep personal and confidential information out of requests.

Drafts are returned as multiline plain text. The backend keeps labeled social links that match the profile URLs supplied to the model and formats them as the last section of the answer. It discards unverified labeled links and removes the link introduction if no links remain.

## Applicant context

The extension sends `applicantContext` to this backend when a saved profile exists, including any résumé imports. Achievements quote saved work or project evidence and record their source.

```json
{
  "application": { "title": "Backend Intern", "company": "EaseOps" },
  "question": "What interests you about working for this company?",
  "companySummary": "EaseOps builds software for hospital operations.",
  "roleSummary": "Build and test backend APIs.",
  "applicantContext": {
    "achievements": [
      { "text": "Verified the API with 700 tests.", "source": { "kind": "project", "title": "Inventory tracker" } }
    ],
    "experiences": [
      { "jobTitle": "Intern", "responsibilities": ["Built an API for internal users."], "startDate": "2025", "current": true }
    ],
    "projects": [
      { "title": "Inventory tracker", "description": "Verified the API with 700 tests.", "technologies": ["Python"], "startDate": "2024-06-01", "endDate": "2024-08" }
    ],
    "skills": ["Python", "FastAPI"],
    "socialLinks": { "github": "https://github.com/example", "portfolio": "https://example.com" }
  }
}
```

`socialLinks` contains saved LinkedIn, GitHub, portfolio, and LeetCode URLs when available. For a named non-free model, the backend includes `applicantContext` in the model request and requires [OpenRouter's zero-data-retention routing](https://openrouter.ai/docs/guides/routing/provider-selection#zero-data-retention-enforcement) with data collection denied. A successful response includes `usedApplicantContext: true` when the model received the profile. Free models and OpenRouter model aliases receive the public job fields and saved social URLs as a top-level `socialLinks` field.

## Connect the side panel

Build the extension from the repository root with the full endpoint URL. For local development:

```sh
VITE_DRAFT_API_URL=http://127.0.0.1:3001/api/application-drafts npm run build
```

On Wellfound, select **Start Application**, then **Autofill**. Autofill uses saved answers first, then sends the job details and available applicant context to the drafting service for supported empty questions about the company or role. Review the inserted answer on the application page before selecting **Send application**. The **Draft answer** preview is available for detected questions that cannot be filled automatically. Keep the OpenRouter key in the backend environment.

## Host it

- Set the host's project directory to `backend`. Use `npm ci` to install and `npm start` to run it.
- Set `OPENROUTER_API_KEY` in the host's environment. To listen on all interfaces, set `HOST=0.0.0.0`. The server honors the host's `PORT` environment variable.
- Serve the API over HTTPS. The route accepts requests without authentication, so anyone who can reach it can use the OpenRouter account's quota.

Run `npm test` from this directory to exercise the endpoint with mocked OpenRouter responses.
