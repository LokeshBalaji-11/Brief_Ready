# System Invariants (I1 - I9)

This document maps each system invariant to the exact automated test names that prove adherence, including hostile-fake tests for all LLM-powered endpoints.

## I1: Deterministic Core Modules (Test-First)
- **Description**: Pure, deterministic algorithms (text normalization, citation location, language detection, vagueness lexicon, contradiction analysis, brief compilation, feasibility rules, diff computation, baseline locking, risk scoring, change-order arithmetic) are implemented test-first.
- **Proving Tests**:
  - `test_exact_match`, `test_paraphrase_none`, `test_one_word_changed_none`, `test_quote_across_newline` (`tests/test_citations_textnorm.py`)
  - `test_language_detection_pure_english`, `test_language_detection_hinglish` (`tests/test_services_pure.py`)
  - `test_vagueness_english`, `test_vagueness_hindi` (`tests/test_services_pure.py`)
  - `test_contradiction_budget_amounts`, `test_contradiction_devanagari_digits` (`tests/test_services_pure.py`)
  - `test_brief_compiler_confirmed_only`, `test_brief_compiler_localized_labels` (`tests/test_brief_questions.py`)
  - `test_feasibility_budget_too_low`, `test_feasibility_timeline_too_tight` (`tests/test_feasibility_rules.py`)
  - `test_diff_identical`, `test_diff_added_removed_changed`, `test_scope_drift_flag` (`tests/test_diff.py`)
  - `test_baseline_lock_and_verify` (`tests/test_baseline_scope.py`)
  - `test_risk_analysis_all_inputs_present` (`tests/test_risk.py`)
  - `test_change_order_calculations_no_tax`, `test_change_order_with_tax` (`tests/test_change_order.py`)

## I2: Deterministic Brief Compilation
- **Description**: The brief is compiled exclusively from confirmed items or client-answered items, defaulting to localized "To be confirmed" literals where unconfirmed. No LLM generation is involved in compiling the brief.
- **Proving Tests**:
  - `test_brief_compiler_confirmed_only` (`tests/test_brief_questions.py`)
  - `test_brief_compiler_localized_labels` (`tests/test_brief_questions.py`)
  - `test_brief_compiler_hostile_case_to_be_confirmed` (`tests/test_brief_questions.py`)

## I3: Data-Driven Configuration Separation
- **Description**: Domain models, effort tables, risk formulas, drift formulas, language labels, and prompts are stored in external data/prompt files, decoupling business rules from code logic.
- **Proving Tests**:
  - `test_feasibility_healthy_project` (uses `data/effort_table.json`) (`tests/test_feasibility_rules.py`)
  - `test_risk_analysis_all_inputs_present` (uses `data/risk_formula.json`) (`tests/test_risk.py`)
  - `test_brief_compiler_localized_labels` (uses `data/labels.json`) (`tests/test_brief_questions.py`)

## I4: Strict Quote Verification & Hostile Fake Defense
- **Description**: Every LLM-extracted quote must be verified by `locate_quote()` against original text after redactive restoration. Fabricated, hallucinated, or hostile fake quotes are automatically dropped, counted, and demoted/rejected.
- **Proving Tests (Hostile Fakes for ALL LLM Endpoints)**:
  - **Analyze**: `test_extraction_hostile_fake_dropped` (`tests/test_extraction.py`)
  - **Feasibility**: `test_feasibility_hostile_fake_budget_dropped` (`tests/test_feasibility_api.py`)
  - **Negotiate**: `test_negotiate_hostile_fake_invented_price_flagged` (`tests/test_negotiate.py`)
  - **Classify**: `test_scope_classify_hostile_fake_dropped` (`tests/test_baseline_scope.py`)
  - **Intake**: `test_intake_merge_indic_and_injection` (`tests/test_intake.py`)
  - **Change-Order Email**: `test_change_order_calculations_no_tax` & `test_api_change_order_endpoint` (`tests/test_change_order.py`)

## I5: Draft-Only Non-Executing Behavior
- **Description**: Brief Ready operates strictly as an analysis and drafting assistant. There is no automated sending, pushing, publishing, or external communication capability in any module or endpoint.
- **Proving Tests**:
  - `test_export_markdown_generation`, `test_export_pdf_generation` (`tests/test_export.py`)
  - `test_api_analyze_with_thread` (`tests/test_ingest_thread.py`)

## I6: Comprehensive Privacy Modes & PII Redaction
- **Description**: Every endpoint supports privacy modes (`off`, `redact`, `no_ai`). `no_ai` performs deterministic checks only (`ai_used=false`) or returns `PRIVACY_MODE_NO_AI` (409) where AI is mandatory. `redact` masks sensitive PII with request-scoped mapping and round-trip restoration.
- **Proving Tests**:
  - `test_redact_email`, `test_redact_phone_plus91`, `test_redact_url`, `test_privacy_mode_no_ai_endpoint` (`tests/test_privacy_redact.py`)
  - `test_analyze_privacy_no_ai` (`tests/test_extraction.py`)

## I7: Strict Schema Validation & JSON Repair Loop
- **Description**: All Pydantic data schemas enforce `extra="forbid"`. LLM outputs undergo robust JSON parsing and exactly one repair retry feeding validation errors back before raising `LLM_INVALID_OUTPUT`.
- **Proving Tests**:
  - `test_json_repair_success_on_retry`, `test_schema_validation_repair_retry`, `test_json_repair_fails_after_retry` (`tests/test_llm.py`)
  - `test_analyze_empty_input_422` (`tests/test_extraction.py`)

## I8: Secure Request Tracing & Structured Logging
- **Description**: Every request is assigned a unique `X-Request-ID` header. Logging records request method, path, status code, and duration without logging request bodies or sensitive tokens.
- **Proving Tests**:
  - `test_request_id_middleware` (`tests/test_backend.py`)
  - `test_logs_contain_no_request_bodies` (`tests/test_security_edges.py`)

## I9: Decimal Precision & Rounding Half-Up
- **Description**: All financial amounts, hourly rates, and tax calculations are performed using Python `Decimal` arithmetic with round half-up (`ROUND_HALF_UP`) and returned as formatted strings.
- **Proving Tests**:
  - `test_decimal_rounding_half_up` (`tests/test_feasibility_rules.py`)
  - `test_change_order_calculations_no_tax`, `test_change_order_with_tax`, `test_change_order_huge_values` (`tests/test_change_order.py`)
