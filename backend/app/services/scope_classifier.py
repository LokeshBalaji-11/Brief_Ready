import json
import os
from typing import Any
from pydantic import BaseModel, ConfigDict
from app.services.citations import locate_quote
from app.services.llm.base import LLMClient, LLM_UNAVAILABLE
from app.services.llm.json_repair import validate_and_repair_json
from app.services.privacy import prepare_privacy_payload
from app.services.redact import restore_quote

PROMPT_PATH = os.path.join(
    os.path.dirname(os.path.dirname(os.path.dirname(__file__))),
    "prompts",
    "scope_classification.txt"
)

DRIFT_FORMULA_PATH = os.path.join(
    os.path.dirname(os.path.dirname(os.path.dirname(__file__))),
    "data",
    "drift_formula.json"
)

def load_prompt() -> str:
    try:
        if os.path.exists(PROMPT_PATH):
            with open(PROMPT_PATH, "r", encoding="utf-8") as f:
                return f.read()
    except Exception:
        pass
    return "Classify scope changes into in, ambiguous, or out with quotes."

SCOPE_PROMPT = load_prompt()

def load_drift_formula() -> dict[str, Any]:
    try:
        if os.path.exists(DRIFT_FORMULA_PATH):
            with open(DRIFT_FORMULA_PATH, "r", encoding="utf-8") as f:
                return json.load(f)
    except Exception:
        pass
    return {
        "formula": "drift_score = min(100, (out_count * 50 + ambiguous_count * 20))",
        "disclaimer": "Drift score measures the proportion of out-of-scope or ambiguous requests compared to the established baseline."
    }

DRIFT_CONFIG = load_drift_formula()

class RawScopeRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    item: str
    classification: str  # in | ambiguous | out
    new_quote: str | None = None
    baseline_quote: str | None = None

class RawScopeOutput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    requests: list[RawScopeRequest]

async def classify_scope_drift(
    client: LLMClient | None,
    baseline_items: list[dict[str, Any]],
    new_message: str,
    privacy_mode: str = "off"
) -> dict[str, Any]:
    privacy_res = prepare_privacy_payload(new_message, mode=privacy_mode, require_ai=(privacy_mode != "no_ai"))
    ai_used = privacy_res["privacy"]["ai_used"]
    redacted_message = privacy_res["text"]
    mapping = privacy_res["mapping"]

    raw_requests = []
    dropped_count = 0

    if ai_used:
        if client is None:
            raise LLM_UNAVAILABLE("LLM client is not configured")

        system_prompt = SCOPE_PROMPT.format(
            baseline_items=baseline_items,
            new_message=redacted_message,
        )
        user_prompt = "Classify scope requests based on data above."

        output = await validate_and_repair_json(
            client=client,
            system=system_prompt,
            user=user_prompt,
            schema=RawScopeOutput,
        )
        raw_requests = output.requests
    else:
        raw_requests = [
            RawScopeRequest(
                item=new_message[:50],
                classification="ambiguous",
                new_quote=None,
                baseline_quote=None,
            )
        ]

    baseline_text_parts = []
    for bi in baseline_items:
        q = bi.get("quote")
        if isinstance(q, dict) and q.get("text"):
            baseline_text_parts.append(q["text"])
        elif isinstance(q, str):
            baseline_text_parts.append(q)
        elif bi.get("title"):
            baseline_text_parts.append(bi["title"])
    baseline_full_text = "\n".join(baseline_text_parts)

    processed_requests = []
    out_count = 0
    ambiguous_count = 0

    for req in raw_requests:
        classification = req.classification
        new_quote_meta = None
        baseline_quote_meta = None

        if req.new_quote:
            restored_nq = restore_quote(req.new_quote, mapping)
            span_nq = locate_quote(new_message, restored_nq)
            if span_nq is not None:
                new_quote_meta = {
                    "text": restored_nq,
                    "cp_start": span_nq.cp_start,
                    "cp_end": span_nq.cp_end,
                    "utf16_start": span_nq.utf16_start,
                    "utf16_end": span_nq.utf16_end,
                }
            else:
                dropped_count += 1
                classification = "ambiguous"

        if req.baseline_quote and baseline_full_text:
            span_bq = locate_quote(baseline_full_text, req.baseline_quote)
            if span_bq is not None:
                baseline_quote_meta = {
                    "text": req.baseline_quote,
                    "cp_start": span_bq.cp_start,
                    "cp_end": span_bq.cp_end,
                    "utf16_start": span_bq.utf16_start,
                    "utf16_end": span_bq.utf16_end,
                }
            else:
                dropped_count += 1

        if classification == "out":
            out_count += 1
        elif classification == "ambiguous":
            ambiguous_count += 1

        processed_requests.append({
            "item": req.item,
            "classification": classification,
            "new_quote": new_quote_meta,
            "baseline_quote": baseline_quote_meta,
        })

    raw_score = (out_count * 50 + ambiguous_count * 20)
    drift_score = min(100.0, float(raw_score))

    formula_text = DRIFT_CONFIG.get("formula", "drift_score = min(100, (out_count * 50 + ambiguous_count * 20))")
    disclaimer = DRIFT_CONFIG.get("disclaimer", "Drift score measures the proportion of out-of-scope or ambiguous requests compared to the established baseline.")

    return {
        "requests": processed_requests,
        "dropped_quotes_count": dropped_count,
        "drift_score": drift_score,
        "formula_text": formula_text,
        "disclaimer": disclaimer,
        "privacy": privacy_res["privacy"],
    }
