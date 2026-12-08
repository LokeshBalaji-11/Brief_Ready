import json
import os
from typing import Any

LABELS_PATH = os.path.join(
    os.path.dirname(os.path.dirname(os.path.dirname(__file__))),
    "data",
    "labels.json"
)

def load_labels() -> dict[str, dict[str, str]]:
    try:
        if os.path.exists(LABELS_PATH):
            with open(LABELS_PATH, "r", encoding="utf-8") as f:
                data = json.load(f)
                if isinstance(data, dict):
                    return {str(k): {str(subk): str(subv) for subk, subv in v.items()} for k, v in data.items() if isinstance(v, dict)}
    except Exception:
        pass
    return {
        "en": {"to_be_confirmed": "To be confirmed"},
        "hi": {"to_be_confirmed": "पुष्टि की जानी बाकी है"},
        "te": {"to_be_confirmed": "నిర్ధారించవలసి ఉంది"}
    }

LABELS = load_labels()

def compile_brief(items: list[dict[str, Any]], language: str = "en") -> dict[str, str]:
    """
    Deterministically compile brief from confirmed items or client answers (SPEC I2, A10).
    Every required field is a cited value, a client answer, or the localized literal "To be confirmed".
    """
    lang = language.lower()
    if lang not in LABELS:
        lang = "en"
    fallback_text = LABELS[lang].get("to_be_confirmed", LABELS["en"]["to_be_confirmed"])

    brief = {
        "scope": fallback_text,
        "timeline": fallback_text,
        "budget": fallback_text,
        "ownership": fallback_text,
        "tech_stack": fallback_text,
        "deliverables": fallback_text,
    }

    for item in items:
        item_id = item.get("id")
        status = item.get("status")
        quote = item.get("quote")
        source = item.get("source")
        answer_text = item.get("answer_text")

        if item_id in brief:
            if status == "confirmed" and quote and isinstance(quote, dict) and quote.get("text"):
                brief[item_id] = str(quote["text"])
            elif source == "client_answer" and answer_text:
                brief[item_id] = f"{answer_text} (Client answered)"

    return brief
