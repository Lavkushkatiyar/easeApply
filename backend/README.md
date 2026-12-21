# Application drafting API

This standalone Express service uses Node.js 22.9 or later. It exposes one route, `POST /api/application-drafts`, and calls `nvidia/nemotron-3.5-super-vl:free` through OpenRouter. The request and draft are validated with Zod.

## Run locally

From this directory, run `npm ci` and copy `.env.example` to `.env`. Set `OPENROUTER_API_KEY` in `.env`, then run `npm start`. With an empty `DRAFT_API_TOKEN`, the server listens on `127.0.0.1:3001` by default.

```bash
curl --fail-with-body http://127.0.0.1:3001/api/application-drafts \
  -H 'Content-Type: application/json' \
  --data '{"application":{"title":"Backend Intern","company":"Example Company"},"question":"What interests you about working for this company?","companySummary":"It builds hospital operations software."}'
```

The endpoint returns `{ "answer": "..." }`. `companySummary` is optional. Send only public job information. The API rejects applicant-profile fields because [NVIDIA's free endpoint](https://openrouter.ai/nvidia/nemotron-3.5-super-vl:free) asks callers to keep personal and confidential information out of requests. Add any personal details locally when reviewing the starter draft.

## Host it

- Set the host's project directory to `backend`. Use `npm ci` to install and `npm start` to run it.
- Add `OPENROUTER_API_KEY` and a randomly generated `DRAFT_API_TOKEN` through the host's environment settings. The access token enables listening on `0.0.0.0`. The server honors the host's `PORT` environment variable.
- Serve the API over HTTPS. Send the pilot access token in `Authorization: Bearer <token>` for each request. Distribute the access token separately to permitted testers and keep it out of the published extension bundle.

Run `npm test` from this directory to exercise the endpoint with mocked OpenRouter responses.
