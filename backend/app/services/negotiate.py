import os
import re
from typing import Any
from pydantic import BaseModel, ConfigDict
from app.services.llm.base import LLMClient, LLM_UNAVAILABLE
from app.services.llm.json_repair import validate_and_repair_json
from app.services.privacy import prepare_privacy_payload

PROMPT_PATH = os.path.join(
    os.path.dirname(os.path.dirname(os.path.dirname(__file__))),
    "prompts",
    "negotiation.txt"
)

def load_prompt() -> str:
    try:
        if os.path.exists(PROMPT_PATH):
            with open(PROMPT_PATH, "r", encoding="utf-8") as f:
                return f.read()
    except Exception:
        pass
    return "Generate two negotiation variants with tone {tone} and output_language {output_language} using placeholders [YOUR RATE] and [PROPOSED DATE]. Data: {brief}, {items}, {target}"

NEGOTIATION_PROMPT = load_prompt()

class NegotiationOutput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    variant_1: str
    variant_2: str

def post_check_hallucinations(text: str, source_text: str) -> list[str]:
    warnings = []
    number_pattern = re.compile(r"\b\d{2,}\b")
    
    source_lower = source_text.lower()
    for match in number_pattern.finditer(text):
        num_str = match.group(0)
        if num_str not in source_lower:
            warnings.append(f"Unverified number or amount detected in draft: '{num_str}' was not found in source text or confirmed items.")

    return warnings

async def generate_negotiation_variants(
    client: LLMClient | None,
    brief: dict[str, str],
    items: list[dict[str, Any]],
    target: str,
    tone: str = "friendly",
    output_language: str = "en",
    privacy_mode: str = "off"
) -> dict[str, Any]:
    combined_source = f"Brief: {brief}\nItems: {items}\nTarget: {target}"
    privacy_res = prepare_privacy_payload(combined_source, mode=privacy_mode, require_ai=(privacy_mode != "no_ai"))
    ai_used = privacy_res["privacy"]["ai_used"]
    redacted_source = privacy_res["text"]

    variant_1 = ""
    variant_2 = ""

    if ai_used:
        if client is None:
            raise LLM_UNAVAILABLE("LLM client is not configured")

        system_prompt = NEGOTIATION_PROMPT.format(
            tone=tone,
            output_language=output_language,
            brief=brief,
            items=items,
            target=target,
        )
        user_prompt = f"Generate negotiation variants based on:\n{redacted_source}"

        output = await validate_and_repair_json(
            client=client,
            system=system_prompt,
            user=user_prompt,
            schema=NegotiationOutput,
        )
        variant_1 = output.variant_1
        variant_2 = output.variant_2
    else:
        variant_1 = f"Thank you for your message. Based on our scope, our rate is [YOUR RATE] and timeline is [PROPOSED DATE]."
        variant_2 = f"We have reviewed your request. Project delivery is set for [PROPOSED DATE] at [YOUR RATE]."

    warnings = []
    warnings.extend(post_check_hallucinations(variant_1, combined_source))
    warnings.extend(post_check_hallucinations(variant_2, combined_source))
    warnings = list(dict.fromkeys(warnings))

    return {
        "variant_1": variant_1,
        "variant_2": variant_2,
        "warnings": warnings,
        "privacy": privacy_res["privacy"],
    }
