import json
import os
import re
from typing import Any

DATA_DIR = os.path.join(
    os.path.dirname(os.path.dirname(os.path.dirname(__file__))),
    "data",
    "vague_terms"
)

def load_vague_lexicons() -> dict[str, list[dict[str, str]]]:
    lexicons = {}
    for lang in ["en", "hi", "te", "hinglish"]:
        path = os.path.join(DATA_DIR, f"{lang}.json")
        try:
            if os.path.exists(path):
                with open(path, "r", encoding="utf-8") as f:
                    data = json.load(f)
                    lexicons[lang] = data.get("terms", [])
        except Exception:
            lexicons[lang] = []
    return lexicons

VAGUE_LEXICONS = load_vague_lexicons()

def detect_vague_terms(text: str) -> list[dict[str, Any]]:
    if not text:
        return []

    matches = []
    text_lower = text.lower()

    term_to_category = {}
    for terms in VAGUE_LEXICONS.values():
        for item in terms:
            t = item.get("term", "").lower()
            c = item.get("category", "quality")
            if t:
                term_to_category[t] = c

    for term, category in term_to_category.items():
        pattern = r"\b" + re.escape(term) + r"\b"
        for match in re.finditer(pattern, text_lower):
            cp_start = match.start()
            cp_end = match.end()
            
            prefix = text[:cp_start]
            matched_str = text[cp_start:cp_end]
            
            utf16_start = len(prefix.encode("utf-16-le")) // 2
            utf16_end = utf16_start + len(matched_str.encode("utf-16-le")) // 2

            matches.append({
                "term": term,
                "category": category,
                "cp_start": cp_start,
                "cp_end": cp_end,
                "utf16_start": utf16_start,
                "utf16_end": utf16_end,
            })

    matches.sort(key=lambda x: (int(str(x["cp_start"])), -int(str(x["cp_end"]))))
    deduped = []
    last_end = -1
    for m in matches:
        start_pos: int = int(str(m["cp_start"]))
        end_pos: int = int(str(m["cp_end"]))
        if start_pos >= last_end:
            deduped.append(m)
            last_end = end_pos

    return deduped
