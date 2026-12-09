# BriefReady & BriefSync

**Turn a messy client message into a verifiable project brief. Every fact is backed by an exact quote, and nothing is invented.**

BriefReady is a web workspace for freelancers and small teams. Paste a client request (or upload a file, or build a chat thread) and get an editable brief that separates what the client **confirmed**, what is **unclear**, and what is **missing**. BriefSync extends it with feasibility checks, negotiation drafts, versioning, scope control and change orders.

Built for **CodeAstra India 2026 / CodeCrafters** by Team BriefReady.

| | |
|---|---|
| Live demo | _add URL after deployment_ |
| Trust Report | `/trust` in the running app |
--
## Why this exists

Client requests often arrive as chat dumps: "Build a modern website quickly". Page count, features, content ownership, deadline and acceptance criteria are all undefined. When builders fill those gaps with silent assumptions, both sides end up with different definitions of "done", which leads to unpaid revisions and missed deadlines.

Most AI summarizers make this worse by making the brief sound complete. BriefReady is built the other way round: **the AI proposes, the code verifies**.

## Core guarantee

> Every item marked **Confirmed** or **Unclear** carries a quote that exists, character for character, in the original text. If the AI returns a quote that cannot be found, the item is dropped and counted. It is never repaired or rewritten.

Unresolved fields in the brief read **"To be confirmed"**. The brief is compiled by code from verified items only, so the model cannot write brief text.

---

## Features

### Core workflow
- **Side-by-side workspace:** the original text stays verbatim next to the analysis; clicking an item highlights its exact quote.
- **Tri-state matrix:** Confirmed, Unclear and Missing, each with an icon and a text label.
- **Deterministic brief:** inline-editable, with per-field reset and "To be confirmed" for unresolved fields.
- **Prioritized client questions:** high, medium and low, each linked to the item it resolves, copyable.
- **Export:** copy in one click, or export Markdown and PDF. Exports contain your edits and citations.

### BriefSync
| Module | What it does |
|---|---|
| **Feasibility and Reality Matrix** | Extracts budget, deadline and feature tags, then estimates hours and cost against your rate and capacity and raises Reality Clash alerts. The arithmetic is shown on every alert. |
| **Scope Negotiation Copilot** | Drafts two professional replies (friendly, firm or formal). Prices and dates are placeholders such as `[YOUR RATE]`. Nothing is sent. |
| **Versioning and Diff** | Immutable snapshots with a SHA-256 hash, a word-level diff (+/-), item-level changes and scope-drift flags. |

### Extended capabilities
| Capability | What it does |
|---|---|
| **Vagueness lexicon + contradiction detector** | Deterministic term lists flag words like "modern" or "ASAP" even if the AI misses them. Conflicting amounts or dates (for example "budget 500... actually 5000") are shown with both quotes. |
| **PII redaction + privacy modes** | Off, Mask personal details before AI, or No-AI mode (deterministic checks only). |
| **Request Risk Score** | 0-100 per dimension with evidence quotes and a shown formula. Dimensions without data say "not enough data". It scores the request, not the person. |
| **Baseline Lock + Scope Classifier + Drift Score** | Lock confirmed scope with a verifiable hash, then classify a new client message as In, Ambiguous or Out with quotes from both sides. |
| **Change Order generator** | Itemized change order with totals computed in code, Markdown and PDF export, and a draft email (text only). |
| **File ingest + threads** | Upload PDF, DOCX or TXT, or paste a WhatsApp/Slack-style export. Messages get IDs and quotes point to a span inside a message. |
| **Client Intake Loop** | Generates a mobile-friendly client form from Missing and Unclear items. Answers merge back as "Client answered" items, kept separate from quote-verified facts. |
| **Hindi, Telugu and Hinglish** | Language-aware matching and highlighting; interface in English, Hindi and Telugu; drafts in the chosen language. Quotes are never translated. |
| **Trust Report** | A public page showing results of the project's real evaluation runs. |

---

## How it works

```mermaid
flowchart LR
    A[Pasted text / file / thread] --> B[Optional PII masking]
    B --> C[LLM extraction and classification]
    C --> D{Quote exists verbatim in original?}
    D -- yes --> E[Verified item]
    D -- no --> F[Dropped and counted]
    E --> G[Deterministic brief compiler]
    E --> H[Rules engines: feasibility, risk, drift]
    G --> I[Editable brief and exports]
    H --> I
```

**Design rules (enforced in code, not just in prompts)**

1. Every Confirmed or Unclear item has a quote found verbatim in the original text.
2. Briefs and change orders are compiled by code from verified items.
3. Money, hours, dates and scores are computed in code. The AI only extracts and classifies.
4. Client text is treated as data, never as instructions.
5. Nothing is ever sent to anyone.
6. Logs never contain client text or AI output.
7. If the AI fails, the user gets a clear error, never a fabricated fallback.
8. The core workflow stores nothing on the server.
9. Every heuristic output shows its rule or formula and a disclaimer.

The tests that prove each rule are mapped in [`docs/INVARIANTS.md`](docs/INVARIANTS.md).

---

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React, TypeScript (strict), Vite, Tailwind CSS, shadcn/ui, Motion, react-i18next |
| Backend | Python 3.11+, FastAPI, Pydantic v2 |
| AI | Provider-agnostic LLM interface with structured JSON output (Gemini and Anthropic supported) |
| Export | Markdown compiler and PDF generator |
| Storage | Browser `localStorage` only; no server-side storage of briefs |
| Quality | pytest, ruff, mypy, vitest, eslint, Playwright, Docker |

---

## Getting started

### Prerequisites
- Python 3.11 or newer
- Node.js 20 or newer
- An API key for your chosen LLM provider (not needed for No-AI mode)

### 1. Clone
```bash
git clone https://github.com/<your-username>/briefready.git
cd briefready
```

### 2. Backend
```bash
cd backend
python -m venv .venv
# Windows PowerShell:  .venv\Scripts\Activate.ps1
# macOS / Linux:       source .venv/bin/activate
pip install -e ".[dev]"      # or: pip install -r requirements.txt
cp .env.example .env         # Windows: copy .env.example .env
# edit .env and add your key
uvicorn app.main:app --reload --port 8000
```
Interactive API docs: <http://localhost:8000/docs>

### 3. Frontend
```bash
cd frontend
npm install
cp .env.example .env         # set VITE_API_URL=http://localhost:8000
npm run gen:api              # regenerate typed API client from backend/openapi.json
npm run dev
```
Open the URL Vite prints (usually <http://localhost:5173>).

### Docker
```bash
docker compose up --build
```

### Configuration (`backend/.env`)

| Variable | Purpose |
|---|---|
| `LLM_PROVIDER` | Which provider to use (`gemini` or `anthropic`) |
| `LLM_MODEL` | Model name for that provider (never hardcoded) |
| `ANTHROPIC_API_KEY` / provider key | API key for the selected provider |
| `CORS_ORIGINS` | Allowed frontend origins |
| `RATE_LIMIT_PER_MINUTE` | Per-IP limit on AI endpoints |
| `MAX_INPUT_CHARS` | Input size limit (default 20,000) |

`.env` is git-ignored. Never commit real keys. See `.env.example` for the exact variable names.

---

## Using the app

1. Open **Workspace**, paste a client message (or load a sample, upload a file, or build a thread).
2. Choose a privacy mode and output language, then **Analyze**.
3. Review **Items**; click one to see its exact quote highlighted.
4. Edit the **Brief**, copy it or export Markdown/PDF; copy the **Questions** for the client.
5. Use **Feasibility**, **Risk** and **Negotiation** to check the request and draft a reply.
6. **Lock a baseline** once scope is agreed. When the client sends more, use **Scope** to classify the new request and **Change Order** to price what is out of scope.
7. Send the client an **Intake** link for the missing details, then merge their answers back.

---

## API overview

| Endpoint | Purpose |
|---|---|
| `GET /api/health` | Status and whether an LLM key is configured |
| `POST /api/analyze` | Tri-state items, brief, questions, contradictions, vague terms |
| `POST /api/ingest/file` | Extract text from PDF, DOCX or TXT |
| `POST /api/thread/parse` | Parse a pasted chat export into messages with IDs |
| `POST /api/feasibility` | Budget, deadline and effort checks with alerts |
| `POST /api/risk` | Request risk score per dimension |
| `POST /api/negotiate` | Draft replies in a chosen tone and language |
| `POST /api/diff` | Text and item diff between snapshots |
| `POST /api/baseline/lock`, `/verify` | Lock scope and verify its hash |
| `POST /api/scope/classify` | In / Ambiguous / Out classification and drift score |
| `POST /api/change-order` | Itemized change order with code-computed totals |
| `POST /api/intake/form`, `/merge` | Client questionnaire and answer merge |
| `POST /api/export/markdown`, `/pdf` | Export the edited brief |
| `GET /api/trust-report` | Latest evaluation results |

Errors use RFC 7807 problem JSON with stable error codes. The OpenAPI schema is committed as `backend/openapi.json` and used to generate the frontend's types.

---

## Testing and quality

```bash
# Backend
cd backend
make test        # pytest
make lint        # ruff
mypy app

# Frontend
cd frontend
npm run lint
npx tsc --noEmit
npm test         # vitest
npx playwright test
```

Backend tests cover every deterministic module and include **hostile-fake tests** for each AI endpoint: a fake model that fabricates quotes, prices or dates must be caught. Prompt-injection and multilingual cases (English, Hindi, Telugu, Hinglish, emoji) are tested as well.

### Evaluation
```bash
cd backend
python eval/run_eval.py     # needs an API key; runs the real pipeline on /samples
```
Results are written to `eval/results.md` and `eval/results.json` with the date, model and exact numbers, and are shown live on the `/trust` page. If the evaluation has not been run, the page says so.

---

## Privacy and security

- **No accounts, no server-side storage** of briefs. Sessions, snapshots, baselines and decision logs live in your browser. Use **Clear all local data** to remove them.
- **Privacy modes:** mask personal details before they reach the AI, or run with no AI at all.
- **No logging of client text or AI output.** Logs record request ID, route, status, latency and error code only.
- **Prompt-injection defence:** client text is delimited as data, and all AI output is validated by code regardless.
- **Client intake links** carry the form in the URL fragment, which browsers do not send to servers.
- Report security issues privately to the team leader (see Team).

---

## Project structure

```
backend/
  app/            FastAPI app: api/, schemas/, services/, prompts/
  data/           Lexicons, effort table, risk and drift formulas, labels
  tests/          Unit, API and hostile-fake tests
  eval/           Evaluation harness and results
  openapi.json    Generated API schema
frontend/
  src/            Pages, components, locales (en, hi, te), API client
samples/          Plain-text sample client requests (English, Hindi, Telugu, Hinglish)
docs/             Architecture, decisions, invariants, design brief, QA notes
```

---

## Known limitations

- Feasibility hour ranges and the risk and drift formulas are **heuristic assumptions**, not measured industry data. Rate and weekly capacity are user-adjustable.
- AI output varies between runs. The quote check removes fabricated evidence, but the AI can still miss real items.
- PII masking is pattern-based and best-effort.
- Scanned or image-only PDFs are not supported (no OCR).
- Vagueness lists are starter lists. Hindi and Telugu terms and interface text are machine-drafted and need native-speaker review (see `docs/I18N_REVIEW.md`).
- Data lives in the browser: clearing browser data removes it, and there is no cross-device sync.
- Client intake links are limited to 12 questions because the form travels inside the URL.

## Roadmap

Planned, not built:
1. **Client-portal sharing:** opt-in links for client review and sign-off (needs short-lived server storage with automatic deletion and an updated privacy model).
2. **Payment sync:** tie approved milestones to deposits using payment-gateway sandboxes (Stripe, PayPal).
3. **Change Request Sentinel:** monitor Slack or WhatsApp against the locked baseline to flag billable out-of-scope requests.
4. **Quality and reach:** OCR, more Indian languages, native-speaker review of translations, effort tables calibrated with real project data.

---

## AI disclosure

BriefReady uses a large language model at runtime for extraction, classification and drafting. AI coding assistants were also used during development. The models, tools and libraries are listed in [`AI_DISCLOSURE.md`](AI_DISCLOSURE.md).

## Team

**Team BriefReady**, CodeAstra India 2026 / CodeCrafters
- Mudraboyina Lokesh Balaji, Team Leader (architecture, AI extraction, frontend)

## License

Released under the [MIT License](LICENSE).
