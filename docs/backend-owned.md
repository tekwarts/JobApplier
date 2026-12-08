# What changes without a Chrome Web Store release

Extensions after 4.0.4 leave these to the JobFiller API (`backend/`). Change them, deploy the backend (or only update
an env var), and every installed copy uses the result on its next request.

## Switch AI model or provider: env vars only, no rebuild

| Env var | Meaning | Default |
|---|---|---|
| `AI_PROVIDER` | `openai` or `gemini` (Gemini on Vertex AI, billed to the GCP project, no key) | `openai` |
| `AI_MODEL` | model id; empty = the provider's default | `gpt-6-luna` / `gemini-3.1-flash-lite` |
| `AI_LOCATION` | Vertex AI location for Gemini | `global` |
| `PRICE_INPUT_PER_M`, `PRICE_CACHED_PER_M`, `PRICE_OUTPUT_PER_M` | list prices, for the admin page's cost figures | gpt-6-luna's |

```bash
# try on dev first, then prod
gcloud run services update jobfiller-api-dev --region us-east1 --update-env-vars AI_PROVIDER=gemini,AI_MODEL=gemini-3.1-flash-lite
# back
gcloud run services update jobfiller-api-dev --region us-east1 --update-env-vars AI_PROVIDER=openai,AI_MODEL=
```

`deploy.sh` keeps these values (it only sets the ones you pass). The admin page's Health tab shows the provider and
model in use and checks that they answer. Before switching prod to another company's model, update the Privacy page
(website/src/pages/Privacy.jsx names OpenAI as the processor).

## How JobFiller AI is built (LangChain)

- `backend/app/llm.py`: `chat_model()` returns the configured LangChain chat model (`ChatOpenAI` or
  `ChatGoogleGenerativeAI` on Vertex AI); `complete()` sends messages with a JSON Schema (structured output) and returns
  the parsed reply and token counts. Another provider is one more branch in `chat_model()` plus its package, e.g.
  `uv add langchain-anthropic` and `ChatAnthropic(...)`.
- `backend/app/ai_tasks.py`: one `Task` per feature: a `ChatPromptTemplate`, the reply's JSON Schema, a function from
  the extension's input to the template's variables, and an optional clean-up of the reply. `TASKS` maps the name the
  extension sends to the Task.
- Tracing: `LANGSMITH_TRACING=true` and `LANGSMITH_API_KEY` show every prompt and reply in LangSmith. That sends users'
  profile text to LangSmith, so use it on dev only.

## Improve AI answers and résumé reading

Edit the prompt templates, `answers_variables` (what of the profile, résumé and job goes in) or `finish_answers` in
`backend/app/ai_tasks.py`, check with `uv run pytest`, deploy dev, try a real application, deploy prod.

## Add an AI feature (e.g. a cover letter)

1. In `ai_tasks.py`: a prompt template, a schema, a variables function, then
   `TASKS["cover_letter"] = Task("cover_letter", PROMPT, SCHEMA, variables)`, and a test in `backend/tests/test_ai.py`.
2. In the extension: one call, `POST /v1/ai {task: "cover_letter", input: {...}}` (see `applykit` in
   `extension/ai-extract.js`), and somewhere to show the result. This part needs a store release, once; from then on
   the feature's prompt and model improve on the server alone.

What needs a release: a new field in a reply that the extension must use (the résumé profile's shape is validated in
`extension/ai-extract.js`), or information the extension does not send yet. It sends the profile's experience,
education, projects, skills, certifications and languages, the résumé text, the job and the questions; never contact
details, demographics, preferences or saved answers.

## Improve question matching: `backend/app/intents.py`

- **Example wordings** (`INTENTS`): add a real application's wording to the right intent.
- **Corrections** (`CORRECTIONS`): a pattern that always gives an intent, before the embeddings. Use `"UNKNOWN"` to
  overrule a wrong match by the extension's rules, so the question goes to JobFiller AI or to the user.
- **Thresholds**: env vars `CLASSIFY_ACCEPT`, `CLASSIFY_MARGIN`, `CLASSIFY_ACCEPT_LEADING`, `CLASSIFY_MARGIN_LEADING`,
  `CLASSIFY_OVERRIDE`, `CLASSIFY_LEAD` (see `embeddings.py`).
- **Extension behaviour**: `CLASSIFY_TIMEOUT_MS` (how long it waits for the API before the rules decide alone,
  default 6000) and `CLASSIFY_TTL_DAYS` (how long it keeps a result, default 14) reach the extension with each reply.

Check every change with `cd backend && uv run python -m eval.run` (tuning and held-out wordings). Any change here
changes the classifier version, so every extension drops its cached results.

Limits: the server can only name intents the extension's `question-engine.js` already answers (a test checks this),
and the extension's own rules still decide first, so a brand-new kind of question, or a change to how an intent is
turned into an answer, needs a release.

## Always needs a release

Anything in `extension/`: form filling, site adapters, the rules, the UI, and the API address itself
(`deploy/prod.json`).
