import os
from typing import Any
from pydantic import BaseModel, ConfigDict
from app.services.llm.base import LLMClient
from app.services.llm.json_repair import validate_and_repair_json
from app.services.privacy import prepare_privacy_payload

PROMPT_PATH = os.path.join(
    os.path.dirname(os.path.dirname(os.path.dirname(__file__))),
    "prompts",
    "intake_form.txt"
)

def load_prompt() -> str:
    try:
        if os.path.exists(PROMPT_PATH):
            with open(PROMPT_PATH, "r", encoding="utf-8") as f:
                return f.read()
    except Exception:
        pass
    return "Generate client intake form questions in {output_language} for missing/unclear items, max 12 questions."

INTAKE_PROMPT = load_prompt()

class FormQuestion(BaseModel):
    model_config = ConfigDict(extra="forbid")
    item_id: str
    question_text: str
    field_type: str = "text"
    required: bool = True

class FormOutput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    questions: list[FormQuestion]

async def generate_intake_form(
    client: LLMClient | None,
    items: list[dict[str, Any]],
    output_language: str = "en",
    privacy_mode: str = "off"
) -> dict[str, Any]:
    unclear_items = [i for i in items if i.get("status") in ("unclear", "missing")]
    if not unclear_items:
        return {"questions": []}

    privacy_res = prepare_privacy_payload(str(unclear_items), mode=privacy_mode, require_ai=(privacy_mode != "no_ai"))
    ai_used = privacy_res["privacy"]["ai_used"]

    questions = []

    if ai_used and client is not None:
        system_prompt = INTAKE_PROMPT.format(output_language=output_language)
        user_prompt = f"Generate intake form questions (max 12) for:\n{privacy_res['text']}"

        try:
            output = await validate_and_repair_json(
                client=client,
                system=system_prompt,
                user=user_prompt,
                schema=FormOutput,
            )
            questions = [q.model_dump() for q in output.questions[:12]]
        except Exception:
            ai_used = False

    if not ai_used or not questions:
        for idx, item in enumerate(unclear_items[:12], 1):
            questions.append({
                "item_id": item.get("id"),
                "question_text": f"Please provide details for {item.get('title', item.get('id'))}:",
                "field_type": "text",
                "required": True,
            })

    return {
        "questions": questions,
        "privacy": privacy_res["privacy"],
    }

def merge_intake_answers(
    current_items: list[dict[str, Any]],
    answers: list[dict[str, Any]],
) -> dict[str, Any]:
    """
    Merge client intake answers into items (SPEC A10).
    Items get source: client_answer, question_id, answer_text, and NO quote.
    Contradictions between answers and original quotes are flagged.
    """
    updated_items = []
    contradictions = []

    item_map = {i.get("id"): i for i in current_items}
    answered_item_ids = set()

    for ans in answers:
        item_id = ans.get("item_id")
        answer_text = ans.get("answer_text", "")
        question_id = ans.get("question_id", "q_unknown")

        if item_id in item_map:
            answered_item_ids.add(item_id)
            orig_item = item_map[item_id]
            orig_quote = orig_item.get("quote")

            if orig_quote and isinstance(orig_quote, dict) and orig_quote.get("text"):
                orig_txt = orig_quote["text"].lower()
                ans_lower = answer_text.lower()
                if len(ans_lower) > 3 and orig_txt not in ans_lower and ans_lower not in orig_txt:
                    contradictions.append({
                        "item_id": item_id,
                        "original_quote": orig_quote["text"],
                        "client_answer": answer_text,
                        "reason": "Client answer conflicts with original extracted quote.",
                    })

            updated_items.append({
                "id": item_id,
                "title": orig_item.get("title", item_id),
                "status": "confirmed",
                "quote": None,
                "source": "client_answer",
                "question_id": question_id,
                "answer_text": answer_text,
            })

    for item_id, item in item_map.items():
        if item_id not in answered_item_ids:
            updated_items.append(item)

    return {
        "items": updated_items,
        "contradictions": contradictions,
    }
