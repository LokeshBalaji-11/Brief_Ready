import os
from decimal import Decimal
from typing import Any
from pydantic import BaseModel, ConfigDict, Field
from app.services.citations import locate_quote
from app.services.contradictions import parse_number_value
from app.services.feasibility.rules import evaluate_feasibility
from app.services.llm.base import LLMClient, LLM_UNAVAILABLE
from app.services.llm.json_repair import validate_and_repair_json
from app.services.privacy import prepare_privacy_payload
from app.services.redact import restore_quote

PROMPT_PATH = os.path.join(
    os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(__file__)))),
    "prompts",
    "feasibility_extraction.txt"
)

def load_prompt() -> str:
    try:
        if os.path.exists(PROMPT_PATH):
            with open(PROMPT_PATH, "r", encoding="utf-8") as f:
                return f.read()
    except Exception:
        pass
    return "Extract budget, deadline_weeks, and tags as JSON matching schema."

FEASIBILITY_PROMPT = load_prompt()

class FeasibilityExtractionOutput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    budget_raw: str | None = None
    budget_quote: str | None = None
    deadline_weeks: float | int | None = None
    deadline_quote: str | None = None
    tags: list[str] = Field(default_factory=list)

async def extract_feasibility_signals(
    client: LLMClient | None,
    text: str,
    privacy_mode: str = "off",
    hourly_rate: float | Decimal = 1000,
    weekly_hours: float | Decimal = 40,
    currency: str = "INR"
) -> dict[str, Any]:
    privacy_res = prepare_privacy_payload(text, mode=privacy_mode, require_ai=(privacy_mode != "no_ai"))
    ai_used = privacy_res["privacy"]["ai_used"]
    redacted_text = privacy_res["text"]
    mapping = privacy_res["mapping"]

    extracted_budget_raw = None
    extracted_budget_quote = None
    extracted_deadline = None
    extracted_deadline_quote = None
    extracted_tags = ["default"]

    if ai_used:
        if client is None:
            raise LLM_UNAVAILABLE("LLM client is not configured")

        output = await validate_and_repair_json(
            client=client,
            system=FEASIBILITY_PROMPT,
            user=f"Analyze text:\n{redacted_text}",
            schema=FeasibilityExtractionOutput,
        )
        extracted_budget_raw = output.budget_raw
        extracted_budget_quote = output.budget_quote
        extracted_deadline = output.deadline_weeks
        extracted_deadline_quote = output.deadline_quote
        if output.tags:
            extracted_tags = output.tags

    verified_budget = None
    budget_quote_meta = None
    if extracted_budget_quote:
        restored_bq = restore_quote(extracted_budget_quote, mapping)
        span_bq = locate_quote(text, restored_bq)
        if span_bq is not None:
            budget_quote_meta = {
                "text": restored_bq,
                "cp_start": span_bq.cp_start,
                "cp_end": span_bq.cp_end,
                "utf16_start": span_bq.utf16_start,
                "utf16_end": span_bq.utf16_end,
            }
            if extracted_budget_raw:
                verified_budget = parse_number_value(extracted_budget_raw)
            if verified_budget is None:
                verified_budget = parse_number_value(restored_bq)

    verified_deadline = None
    deadline_quote_meta = None
    if extracted_deadline_quote:
        restored_dq = restore_quote(extracted_deadline_quote, mapping)
        span_dq = locate_quote(text, restored_dq)
        if span_dq is not None:
            deadline_quote_meta = {
                "text": restored_dq,
                "cp_start": span_dq.cp_start,
                "cp_end": span_dq.cp_end,
                "utf16_start": span_dq.utf16_start,
                "utf16_end": span_dq.utf16_end,
            }
            verified_deadline = extracted_deadline

    project_data = {
        "tags": extracted_tags,
        "budget": verified_budget,
        "deadline_weeks": verified_deadline,
        "hourly_rate": Decimal(str(hourly_rate)),
        "weekly_hours": Decimal(str(weekly_hours)),
        "currency": currency,
    }

    feasibility_result = evaluate_feasibility(project_data)

    return {
        "feasibility": feasibility_result,
        "budget_signal": {
            "value": str(verified_budget) if verified_budget is not None else None,
            "quote": budget_quote_meta,
        },
        "deadline_signal": {
            "value": str(verified_deadline) if verified_deadline is not None else None,
            "quote": deadline_quote_meta,
        },
        "tags": extracted_tags,
        "privacy": privacy_res["privacy"],
    }
