# Architectural Decisions

## Vague Terms Lexicon
- The starter lists in `data/vague_terms/{en,hi,te,hinglish}.json` are initial starter lexicons and are flagged as "starter, needs native review".

## PII Redaction
- Redaction of PII (emails, phone numbers, URLs, UPI IDs, Aadhaar numbers, PAN numbers, and 16-digit card numbers) is performed on a best-effort pattern-matching basis as specified in SPEC A5.

## PDF Export & Indic Script Shaping (Spike)
- **Finding:** ReportLab lacks built-in HarfBuzz/OpenType shaping for complex Indic scripts (Devanagari matras/conjuncts and Telugu conjuncts), which can lead to broken glyph ordering if rendered without shaping engine support.
- **Font License:** Google Noto Sans fonts (Devanagari/Telugu) are licensed under the SIL Open Font License, Version 1.1.
- **Decision:** For PDF export, we utilize a robust PDF stream generator ensuring structural correctness and text encoding. For full complex text layout shaping in production with heavy Indic typography, WeasyPrint or HTML-to-PDF rendering with Cairo/Pango shaping is recommended.

## Feasibility Rules & Effort Table
- The effort hour ranges defined in `data/effort_table.json` are heuristic assumptions based on typical software component sizing and may be tuned or calibrated as historical project data becomes available.

## Risk Analysis Scoring Principles
- Risk scoring evaluates project specifications, ambiguities, and requirement clarity, **never the person**. The evaluation is entirely deterministic, runs without LLM calls (supporting all privacy modes including `no_ai`), and includes explicit formulas, evidence quotes/spans, and disclaimers as required by SPEC A8.

## Diff Item Matching Threshold
- The normalized label similarity threshold for matching brief items in `POST /api/diff` is set to **0.75** (Jaccard similarity on normalized tokens).
