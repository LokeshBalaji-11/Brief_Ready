# Multilingual QA Report

Date: 2026-12-08  
Environment: FastAPI backend (`http://127.0.0.1:8000`) + production Vite frontend (`vite preview --host 127.0.0.1 --port 4173` built with `VITE_API_URL=http://127.0.0.1:8000`) + headless Chrome CDP.

---

## 1. Locale Completeness & Defects Found / Fixed

### Defect Fixed
- **`frontend/src/locales/te.json` missing 44 keys**: Key-parity audit against `en.json` (`402` keys) revealed 44 missing Telugu keys (`landing.howItWorks.*`, `landing.features.*`, `landing.honest.*`, `landing.footer.*`, and `clientForm.*`). All 44 keys were translated and added to `te.json`. Re-running parity check confirmed:
  - Missing in `hi.json`: `[]` (`0` missing)
  - Missing in `te.json`: `[]` (`0` missing)

### Environment / Backend Observation
- Calling `POST /api/analyze` with `privacy_mode: "off"` failed with `500 Internal Server Error` (`LLM_UNAVAILABLE: Anthropic API error (status 401): invalid x-api-key`) because no valid Anthropic API key is configured in the local environment.
- Switching the UI to **`No-AI mode (deterministic checks only)`** (`privacy_mode: "no_ai"`) allowed full live-backend end-to-end execution of `POST /api/analyze`, `POST /api/thread/parse`, `POST /api/export/markdown`, and `POST /api/export/pdf` across all 5 samples.

---

## 2. Live UI Sample Runs & Screenshot Observations

| Sample | UI Language | Viewport | Overflow (`scrollWidth > innerWidth`) | Conjuncts & Script Rendering | Highlights & Offsets | Exports (`/api/export/markdown`, `/api/export/pdf`) |
| --- | --- | --- | --- | --- | --- | --- |
| Landing (`/` mobile) | `hi` | `375×812` | `false` (`375 === 375`) | Noto Sans Devanagari rendered cleanly (`साक्ष्य डेस्क`, `अव्यवस्थित`, `क्लाइंट`, `पुष्ट`) | N/A | N/A |
| Landing (`/` mobile) | `te` | `375×812` | `false` (`375 === 375`) | Noto Sans Telugu rendered cleanly (`సాక్ష్య డెస్క్`, `ధృవీకరించదగిన`, `ప్రాజెక్ట్`) | N/A | N/A |
| `samples/en_bakery.txt` | `en` | `1280×800` | `false` (`1265 <= 1280`) | Latin Noto Sans | Exact highlights for `"modern"` and `"ASAP"` (`vague` tag + dotted underline) | MD `200` (`464` chars), PDF `200` (`1180` bytes) |
| `🚀 ` + `samples/hi_coaching.txt` | `hi` | `1280×800` | `false` (`1265 <= 1280`) | Surrogate-pair emoji `🚀` + Devanagari conjuncts (`इंस्टिट्यूट`, `वेबसाइट`, `एडमिन`) rendered intact | `0` lexicon hits in `no_ai` mode (backend `hi.json` lexicon uses Romanized terms like `jaldi`) | MD `200` (`503` chars), PDF `200` (`1219` bytes) |
| `samples/te_clinic.txt` | `te` | `1280×800` | `false` (`1265 <= 1280`) | Telugu conjuncts (`ఆన్‌లైన్`, `అపాయింట్‌మెంట్`, `వెబ్‌సైట్`, `సపోర్ట్`) rendered intact | `0` lexicon hits in `no_ai` mode (backend `te.json` lexicon uses Romanized terms like `tvaraga`) | MD `200` (`481` chars), PDF `200` (`1198` bytes) |
| `samples/hinglish_ecom.txt` | `en` | `1280×800` | `false` (`1265 <= 1280`) | Hinglish Latin rendered cleanly | Exact highlight for `"fast"` (`vague` tag + dotted underline); `Contradictions: 1` | MD `200` (`484` chars), PDF `200` (`1201` bytes) |
| `backend/samples/whatsapp_thread.txt` | `en` | `1280×800` | `false` (`1265 <= 1280`) | Thread cards `m1` (`Rohan`), `m2` (`Sneha`), `m3` (`Rohan`) rendered cleanly | `thread[]` sent to `/api/analyze`; `1` vague term + `1` contradiction detected | Verified via `InputSources.test.tsx` for `m2` `<mark>` span |

Note on UTF-16 Indic + Emoji `<mark>` offsets: Because live LLM extraction (`privacy_mode: "off"`) was unavailable without a valid API key, exact `<mark>` span slicing with Devanagari conjuncts, Telugu matras, and surrogate-pair emoji was additionally verified in Vitest (`highlight.test.ts`, `VersionsTab.test.tsx`, `InputSources.test.tsx`).

---

## 3. Strings Requiring Native-Speaker Review

All Hindi (`frontend/src/locales/hi.json`) and Telugu (`frontend/src/locales/te.json`) UI strings below were machine-drafted and should be reviewed by native speakers for natural phrasing, formal/informal register, and domain accuracy ("evidence desk", scope, and billing terminology).

### Complete Namespace List (`hi.json` and `te.json`)
- `app.*` (`tagline`, `skipToContent`)
- `nav.*` (`landing`, `workspace`, `trust`, `privacy`, `clientForm`)
- `theme.*` (`label`, `light`, `dark`, `toggleAria`)
- `language.*` (`label`, `selectAria`)
- `states.*` (`confirmed`, `unclear`, `missing`)
- `common.*` (`copy`, `copied`, `copySuccess`, `close`, `cancel`, `confirm`, `retry`, `loading`, `elapsed`, `clearData`, `clearDataConfirmTitle`, `clearDataConfirmBody`, `clearDataSuccess`, `notBuiltYetTitle`, `notBuiltYetBody`, `openWorkspace`)
- `errors.*` (`defaultTitle`, `defaultBody`, `codeLabel`, `networkError`, `unknownError`, `privacyModeNoAi.*`)
- `empty.*` (`defaultTitle`, `defaultBody`, `workspaceTitle`, `workspaceBody`)
- `landing.*` (`badge`, `headline`, `subheadline`, `ctaWorkspace`, `ctaTrust`, `trustRow`, `illustrationLabel`, `illustrationTitle`, `illustrationInputLabel`, `illustrationInputSample`, `illustrationOutputLabel`, `illustrationItem1`, `illustrationItem1Quote`, `illustrationItem2`, `illustrationItem2Quote`, `illustrationItem3`, `illustrationItem3Quote`, `howItWorks.*`, `features.*`, `honest.*`, `footer.*`)
- `workspace.sidebar.*`
- `workspace.groups.*` (`analyze`, `reality`, `reply`, `changes`, `client`)
- `workspace.tabs.*` (`items`, `vagueTerms`, `contradictions`, `brief`, `questions`, `feasibility`, `risk`, `negotiation`, `versions`, `scope`, `changeOrder`, `intake`)
- `workspace.panes.*`
- `workspace.actions.*`
- `workspace.items.*`
- `workspace.verification.*`
- `workspace.lexicon.*`
- `workspace.contradictions.*`
- `workspace.brief.*`
- `workspace.questions.*`
- `workspace.feasibility.*`
- `workspace.risk.*`
- `workspace.negotiation.*`
- `workspace.versions.*`
- `workspace.scope.*`
- `workspace.changeOrder.*`
- `workspace.inputSources.*`
- `workspace.privacy.*`
- `routes.trust.*`
- `routes.privacy.*`
- `routes.clientForm.*`
- `clientForm.*` (`title`, `subtitle`, `copyAnswers`, `copiedAnswers`, `emptyForm`)
