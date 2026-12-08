import os
from typing import Any

from pydantic import BaseModel, ConfigDict

from app.services.brief_compiler import compile_brief
from app.services.citations import locate_quote
from app.services.contradictions import detect_contradictions
from app.services.language import detect_languages
from app.services.llm.base import LLM_UNAVAILABLE, LLMClient
from app.services.llm.json_repair import validate_and_repair_json
from app.services.privacy import prepare_privacy_payload
from app.services.questions import generate_questions
from app.services.redact import restore_quote
from app.services.vagueness import detect_vague_terms

PROMPT_PATH = os.path.join(
    os.path.dirname(os.path.dirname(os.path.dirname(__file__))),
    "prompts",
    "extraction.txt"
)

def load_prompt_template() -> str:
    try:
        if os.path.exists(PROMPT_PATH):
            with open(PROMPT_PATH, "r", encoding="utf-8") as f:
                return f.read()
    except Exception:
        pass
    return "Extract checklist items (scope, timeline, budget, ownership, tech_stack, deliverables) as JSON matching schema."

PROMPT_TEMPLATE = load_prompt_template()

CHECKLIST_ITEMS = [
    {"id": "scope", "title": "Project Scope"},
    {"id": "timeline", "title": "Timeline & Deadlines"},
    {"id": "budget", "title": "Budget & Financials"},
    {"id": "ownership", "title": "Ownership & Roles"},
    {"id": "tech_stack", "title": "Technology Stack"},
    {"id": "deliverables", "title": "Key Deliverables"},
]

class RawExtractedItem(BaseModel):
    model_config = ConfigDict(extra="forbid")
    id: str
    title: str
    status: str  # confirmed | unclear | missing
    quote: str | None = None
    source: str = "client_text"

class RawExtractionOutput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    items: list[RawExtractedItem]

async def extract_requirements(
    client: LLMClient | None,
    text: str | None = None,
    thread: list[dict[str, Any]] | None = None,
    privacy_mode: str = "off",
    output_language: str = "match_input"
) -> dict[str, Any]:
    if thread and not text:
        full_text_parts = []
        for m in thread:
            speaker = m.get("speaker", "User")
            msg_text = m.get("text", "")
            full_text_parts.append(f"{speaker}: {msg_text}")
        text = "\n".join(full_text_parts)
    elif not text:
        text = ""

    privacy_res = prepare_privacy_payload(text, mode=privacy_mode, require_ai=(privacy_mode != "no_ai"))
    ai_used = privacy_res["privacy"]["ai_used"]
    redacted_text = privacy_res["text"]
    mapping = privacy_res["mapping"]

    raw_items = []
    dropped_count = 0

    if ai_used:
        if client is None:
            raise LLM_UNAVAILABLE("LLM client is not configured")
        
        system_prompt = PROMPT_TEMPLATE
        user_prompt = f"Please analyze the following text and extract checklist items:\n{redacted_text}"

        output = await validate_and_repair_json(
            client=client,
            system=system_prompt,
            user=user_prompt,
            schema=RawExtractionOutput
        )
        raw_items = output.items
    else:
        for chk in CHECKLIST_ITEMS:
            raw_items.append(RawExtractedItem(
                id=chk["id"],
                title=chk["title"],
                status="missing",
                quote=None,
                source="deterministic"
            ))

    processed_items = []
    for item in raw_items:
        quote_meta = None
        status = item.status
        if item.quote:
            restored = restore_quote(item.quote, mapping)
            span = locate_quote(text, restored)
            if span is not None:
                msg_id = None
                if thread:
                    curr_offset = 0
                    for m in thread:
                        m_text = f"{m.get('speaker', 'User')}: {m.get('text', '')}"
                        m_start = curr_offset
                        m_end = curr_offset + len(m_text)
                        if span.cp_start >= m_start and span.cp_end <= m_end:
                            msg_id = m.get("id")
                            break
                        curr_offset = m_end + 1

                quote_meta = {
                    "text": restored,
                    "cp_start": span.cp_start,
                    "cp_end": span.cp_end,
                    "utf16_start": span.utf16_start,
                    "utf16_end": span.utf16_end,
                }
                if msg_id:
                    quote_meta["message_id"] = msg_id
            else:
                dropped_count += 1
                status = "unclear" if status == "confirmed" else status

        processed_items.append({
            "id": item.id,
            "title": item.title,
            "status": status,
            "quote": quote_meta,
            "source": item.source,
        })

    vague_matches = detect_vague_terms(text)
    lexicon_items = []
    for vm in vague_matches:
        lexicon_items.append({
            "term": vm["term"],
            "category": vm["category"],
            "source": "lexicon",
            "span": {
                "cp_start": vm["cp_start"],
                "cp_end": vm["cp_end"],
                "utf16_start": vm["utf16_start"],
                "utf16_end": vm["utf16_end"],
            }
        })

    contradictions = detect_contradictions(text)
    segments, language_list = detect_languages(text)

    resolved_lang = "en"
    if output_language == "match_input":
        if language_list:
            resolved_lang = language_list[0]
            if resolved_lang == "hinglish":
                resolved_lang = "en"
    else:
        resolved_lang = output_language

    brief = compile_brief(processed_items, language=resolved_lang)
    questions = await generate_questions(
        client=client if privacy_mode != "no_ai" else None,
        items=processed_items,
        output_language=resolved_lang
    )

    return {
        "items": processed_items,
        "brief": brief,
        "questions": questions,
        "dropped_quotes_count": dropped_count,
        "lexicon_items": lexicon_items,
        "contradictions": contradictions,
        "language_segments": segments,
        "languages": language_list,
        "privacy": privacy_res["privacy"],
    }
