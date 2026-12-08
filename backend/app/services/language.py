import json
import os
from typing import Any

HINGLISH_MARKERS_PATH = os.path.join(
    os.path.dirname(os.path.dirname(os.path.dirname(__file__))),
    "data",
    "hinglish_markers.json"
)

def load_hinglish_markers() -> set[str]:
    try:
        if os.path.exists(HINGLISH_MARKERS_PATH):
            with open(HINGLISH_MARKERS_PATH, "r", encoding="utf-8") as f:
                data = json.load(f)
                return {marker.lower() for marker in data.get("markers", [])}
    except Exception:
        pass
    return {
        "bhai", "yaar", "karna", "hona", "kya", "hai", "nahi", "kar", "hain",
        "tha", "raha", "wala", "mein", "ek", "sab", "toh", "kaise", "kab",
        "kahan", "kyun", "wali", "wale", "karo", "bhi", "hi"
    }

HINGLISH_MARKERS = load_hinglish_markers()

def detect_script(text: str) -> str:
    lat_count = 0
    dev_count = 0
    tel_count = 0
    for ch in text:
        code = ord(ch)
        if (0x0041 <= code <= 0x024F) or (0x0061 <= code <= 0x007A):
            lat_count += 1
        elif 0x0900 <= code <= 0x097F:
            dev_count += 1
        elif 0x0C00 <= code <= 0x0C7F:
            tel_count += 1

    total = lat_count + dev_count + tel_count
    if total == 0:
        return "neutral"
    
    max_count = max(lat_count, dev_count, tel_count)
    if max_count == dev_count:
        return "devanagari"
    if max_count == tel_count:
        return "telugu"
    return "latin"

def detect_languages(text: str) -> tuple[list[dict[str, Any]], list[str]]:
    if not text or not text.strip():
        return [], []

    script = detect_script(text)
    lang = "en"
    if script == "devanagari":
        lang = "hi"
    elif script == "telugu":
        lang = "te"
    elif script == "latin":
        words = text.lower().split()
        marker_hits = sum(1 for w in words if w in HINGLISH_MARKERS)
        if marker_hits >= 1 or any(m in text.lower() for m in ["bhai", "yaar", "karna", "hai", "nahi"]):
            lang = "hinglish"
        else:
            lang = "en"

    segment = {
        "text": text,
        "lang": lang,
        "start": 0,
        "end": len(text)
    }
    
    langs = [lang]
    if lang == "hinglish":
        langs.append("en")

    return [segment], list(dict.fromkeys(langs))
