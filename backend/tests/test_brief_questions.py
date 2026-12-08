from typing import Any

import pytest

from app.services.brief_compiler import compile_brief
from app.services.questions import generate_questions
from tests.fakes import FakeLLMClient


def test_brief_compiler_confirmed_only() -> None:
    items: list[dict[str, Any]] = [
        {"id": "scope", "title": "Scope", "status": "confirmed", "quote": {"text": "Building a mobile app", "cp_start": 0, "cp_end": 20, "utf16_start": 0, "utf16_end": 20}, "source": "client_text"},
        {"id": "budget", "title": "Budget", "status": "unclear", "quote": None, "source": "client_text"},
    ]
    brief = compile_brief(items, language="en")
    assert brief["scope"] == "Building a mobile app"
    assert brief["budget"] == "To be confirmed"

def test_brief_compiler_localized_labels() -> None:
    items: list[dict[str, Any]] = [
        {"id": "budget", "title": "Budget", "status": "missing", "quote": None, "source": "client_text"},
    ]
    brief_hi = compile_brief(items, language="hi")
    assert brief_hi["budget"] == "पुष्टि की जानी बाकी है"

    brief_te = compile_brief(items, language="te")
    assert brief_te["budget"] == "నిర్ధారించవలసి ఉంది"

def test_brief_compiler_hostile_case_to_be_confirmed() -> None:
    items: list[dict[str, Any]] = [
        {"id": "timeline", "title": "Timeline", "status": "unclear", "quote": None, "source": "client_text"},
    ]
    brief = compile_brief(items, language="en")
    assert brief["timeline"] == "To be confirmed"

@pytest.mark.asyncio
async def test_questions_generation_hindi_telugu() -> None:
    fake_questions_json = """
    {
        "questions": [
            {
                "item_id": "budget",
                "question": "बजट क्या है?",
                "priority": 1
            },
            {
                "item_id": "timeline",
                "question": "ఎప్పుడు పూర్తి చేయాలి?",
                "priority": 2
            }
        ]
    }
    """
    client = FakeLLMClient([fake_questions_json])
    unclear_items: list[dict[str, Any]] = [
        {"id": "budget", "title": "Budget", "status": "missing"},
        {"id": "timeline", "title": "Timeline", "status": "unclear"}
    ]
    questions = await generate_questions(
        client=client,
        items=unclear_items,
        output_language="hi"
    )
    assert len(questions) == 2
    assert questions[0]["item_id"] == "budget"
    assert questions[0]["priority"] == 1
    assert "बजट" in questions[0]["question"]
    assert questions[1]["item_id"] == "timeline"
    assert "ఎప్పుడు" in questions[1]["question"]
