# Application drafting API

This standalone Express service uses Node.js 22.9 or later. It exposes one route, `POST /api/application-drafts`, and calls the configured `OPENROUTER_MODEL`. The environment template selects `nvidia/nemotron-3.5-super-vl:free`. The request and draft are validated with Zod.

## Run locally

From this directory, run `npm ci` and copy `.env.example` to `.env`. Set `OPENROUTER_API_KEY` in `.env`, then run `npm start`. With an empty `DRAFT_API_TOKEN`, the server listens on `127.0.0.1:3001` by default.

```bash
curl --fail-with-body http://127.0.0.1:3001/api/application-drafts \
  -H 'Content-Type: application/json' \
  --data '{"application":{"title":"Backend Intern","company":"Example Company"},"question":"What interests you about working for this company?","companySummary":"It builds hospital operations software."}'
```

The endpoint returns `{ "answer": "..." }`. `companySummary` and `roleSummary` are optional public excerpts. The app uses their details to give the draft a specific reason for applying. [NVIDIA's free endpoint](https://openrouter.ai/nvidia/nemotron-3.5-super-vl:free) asks callers to keep personal and confidential information out of requests.

## Draft from selected applicant experience

For profile-based drafting, set `OPENROUTER_MODEL=openai/gpt-4o-mini` and `ALLOW_APPLICANT_CONTEXT=true` in the backend environment, then restart. Use a model with an endpoint that supports structured output and [OpenRouter's zero-data-retention routing](https://openrouter.ai/docs/guides/routing/provider-selection). If no eligible endpoint is available, the request fails.

With the applicant's permission, add only job-relevant experience to the existing request. For example:

```json
{
  "application": { "title": "Backend Intern", "company": "Example Company" },
  "question": "What interests you about working for this company?",
  "companySummary": "It builds hospital operations software.",
  "roleSummary": "Build APIs for hospital teams.",
  "applicant": {
    "skills": ["Python"],
    "experience": [],
    "projects": [
      {
        "title": "Inventory tracker",
        "description": "Built an API for tracking equipment.",
        "technologies": ["Python"]
      }
    ]
  }
}
```

Work entries use `jobTitle` and a `responsibilities` array. The request accepts up to three projects and three work entries. Put contact details and confidential work in neither the request fields nor the public summaries.

## Connect the side panel

Build the extension from the repository root with the full endpoint URL. For local development:

```sh
VITE_DRAFT_API_URL=http://127.0.0.1:3001/api/application-drafts npm run build
```

On a job application with a company-interest or role-interest question, select **Start Application** to review the fields. In **Application draft**, enter the pilot token if the backend requires one. Check the profile option to include selected skills, projects, and responsibilities from the saved profile, including experience already imported from a résumé. Select **Draft answer** to preview and edit the result. Keep the OpenRouter key in the backend environment.

## Host it

- Set the host's project directory to `backend`. Use `npm ci` to install and `npm start` to run it.
- Add `OPENROUTER_API_KEY` and a randomly generated `DRAFT_API_TOKEN` through the host's environment settings. The access token enables listening on `0.0.0.0`. The server honors the host's `PORT` environment variable.
- Serve the API over HTTPS. Send the pilot access token in `Authorization: Bearer <token>` for each request. Distribute the access token separately to permitted testers and keep it out of the published extension bundle.

Run `npm test` from this directory to exercise the endpoint with mocked OpenRouter responses.
