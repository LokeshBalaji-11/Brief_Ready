import base64
import hashlib
import json
import os
from decimal import ROUND_HALF_UP, Decimal
from typing import Any
from pydantic import BaseModel, ConfigDict
from app.services.export_markdown import export_markdown
from app.services.export_pdf import export_pdf
from app.services.llm.base import LLMClient, LLM_UNAVAILABLE
from app.services.llm.json_repair import validate_and_repair_json
from app.services.privacy import prepare_privacy_payload

PROMPT_PATH = os.path.join(
    os.path.dirname(os.path.dirname(os.path.dirname(__file__))),
    "prompts",
    "change_order_email.txt"
)

def load_prompt() -> str:
    try:
        if os.path.exists(PROMPT_PATH):
            with open(PROMPT_PATH, "r", encoding="utf-8") as f:
                return f.read()
    except Exception:
        pass
    return "Draft a professional email notifying the client of a scope change order in {output_language}."

EMAIL_PROMPT = load_prompt()

class EmailDraftOutput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    email_subject: str
    email_body: str

def compute_change_order_math(
    items: list[dict[str, Any]],
    hourly_rate: Decimal | float,
    currency: str = "INR",
    tax_percent: Decimal | float | None = None,
    deadline_impact: str | None = None,
) -> dict[str, Any]:
    rate_dec = Decimal(str(hourly_rate))
    itemized = []
    subtotal = Decimal("0.00")

    for item in items:
        desc = item.get("description", "Scope addition")
        hrs = Decimal(str(item.get("hours", 0)))
        amount = (hrs * rate_dec).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
        subtotal += amount
        itemized.append({
            "description": desc,
            "hours": str(hrs),
            "rate": str(rate_dec),
            "amount": str(amount),
        })

    subtotal = subtotal.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    
    tax_dec = Decimal("0.00")
    if tax_percent is not None:
        tax_rate = Decimal(str(tax_percent)) / Decimal("100")
        tax_dec = (subtotal * tax_rate).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)

    total = (subtotal + tax_dec).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)

    payload = {
        "itemized": itemized,
        "subtotal": str(subtotal),
        "tax": str(tax_dec),
        "total": str(total),
        "currency": currency,
        "deadline_impact": deadline_impact,
    }

    canonical = json.dumps(payload, sort_keys=True, separators=(",", ":"), ensure_ascii=False).encode("utf-8")
    content_hash = hashlib.sha256(canonical).hexdigest()

    payload["content_hash"] = content_hash
    return payload

compute_change_order = compute_change_order_math

async def generate_change_order(
    client: LLMClient | None,
    items: list[dict[str, Any]],
    hourly_rate: Decimal | float,
    currency: str = "INR",
    tax_percent: Decimal | float | None = None,
    deadline_impact: str | None = None,
    output_language: str = "en",
    privacy_mode: str = "off",
) -> dict[str, Any]:
    math_result = compute_change_order_math(
        items=items,
        hourly_rate=hourly_rate,
        currency=currency,
        tax_percent=tax_percent,
        deadline_impact=deadline_impact,
    )

    privacy_res = prepare_privacy_payload(json.dumps(math_result), mode=privacy_mode, require_ai=(privacy_mode != "no_ai"))
    ai_used = privacy_res["privacy"]["ai_used"]

    email_subject = "Change Order Proposal"
    email_body = f"Please review the attached change order for scope additions. Total: {math_result['total']} {currency}."

    if ai_used:
        if client is None:
            raise LLM_UNAVAILABLE("LLM client is not configured")

        system_prompt = EMAIL_PROMPT.format(output_language=output_language)
        user_prompt = f"Draft change order email based on:\n{privacy_res['text']}"

        try:
            output = await validate_and_repair_json(
                client=client,
                system=system_prompt,
                user=user_prompt,
                schema=EmailDraftOutput,
            )
            email_subject = output.email_subject
            email_body = output.email_body
        except Exception:
            pass

    brief_sim = {
        "scope": f"Change Order Scope Additions ({len(items)} items)",
        "timeline": deadline_impact or "To be confirmed",
        "budget": f"{math_result['total']} {currency}",
        "ownership": "To be confirmed",
        "tech_stack": "To be confirmed",
        "deliverables": ", ".join(i.get("description", "") for i in items),
    }
    items_sim = [
        {"id": f"co_{idx}", "title": i.get("description"), "status": "confirmed", "quote": {"text": f"{i.get('description')} ({i.get('hours')} hrs)"}}
        for idx, i in enumerate(items, 1)
    ]
    questions_sim = []

    markdown_export = export_markdown(brief_sim, items_sim, questions_sim)
    pdf_bytes = export_pdf(brief_sim, items_sim, questions_sim)
    pdf_base64 = base64.b64encode(pdf_bytes).decode("ascii")

    return {
        **math_result,
        "email_draft": {
            "subject": email_subject,
            "body": email_body,
        },
        "markdown_export": markdown_export,
        "pdf_export": pdf_base64,
        "privacy": privacy_res["privacy"],
    }
