import os
from typing import Any

from pydantic import BaseModel, ConfigDict, Field

from app.services.llm.base import LLMClient
from app.services.llm.json_repair import validate_and_repair_json

QUESTIONS_PROMPT_PATH = os.path.join(
    os.path.dirname(os.path.dirname(os.path.dirname(__file__))),
    "prompts",
    "questions.txt"
)

def load_questions_prompt() -> str:
    try:
        if os.path.exists(QUESTIONS_PROMPT_PATH):
            with open(QUESTIONS_PROMPT_PATH, "r", encoding="utf-8") as f:
                return f.read()
    except Exception:
        pass
    return "Draft questions for unclear/missing items in output_language ({output_language}) referencing item_id, sorted by priority."

QUESTIONS_PROMPT_TEMPLATE = load_questions_prompt()

class GeneratedQuestion(BaseModel):
    model_config = ConfigDict(extra="forbid")
    item_id: str
    question: str
    priority: int = Field(..., ge=1)

class QuestionsOutput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    questions: list[GeneratedQuestion]

async def generate_questions(
    client: LLMClient | None,
    items: list[dict[str, Any]],
    output_language: str = "en"
) -> list[dict[str, Any]]:
    unclear_items = [i for i in items if i.get("status") in ("unclear", "missing")]
    if not unclear_items:
        return []

    if client is None:
        fallback = []
        for idx, item in enumerate(unclear_items, 1):
            fallback.append({
                "item_id": item["id"],
                "question": f"Please clarify details for {item['title']}.",
                "priority": idx,
            })
        return fallback

    system_prompt = QUESTIONS_PROMPT_TEMPLATE.format(output_language=output_language)
    user_prompt = f"Unclear or missing items to generate questions for:\n{unclear_items}\nOutput language: {output_language}"

    try:
        output = await validate_and_repair_json(
            client=client,
            system=system_prompt,
            user=user_prompt,
            schema=QuestionsOutput,
        )
        sorted_qs = sorted(output.questions, key=lambda q: q.priority)
        return [q.model_dump() for q in sorted_qs]
    except Exception:
        fallback = []
        for idx, item in enumerate(unclear_items, 1):
            fallback.append({
                "item_id": item["id"],
                "question": f"Please clarify details for {item['title']}.",
                "priority": idx,
            })
        return fallback
