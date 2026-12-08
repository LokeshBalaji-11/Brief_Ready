import re
import unicodedata

STRIP_CHARS = {
    "‍",  # ZWJ
    "‌",  # ZWNJ
    "\u200b",  # ZWSP
    "﻿",  # BOM
}

QUOTE_MAP = str.maketrans({
    "“": "\"",
    "”": "\"",
    "„": "\"",
    "‟": "\"",
    "‘": "'",
    "’": "'",
    "‚": "'",
    "‛": "'",
})

def normalize_text(text: str) -> str:
    """
    Normalize text according to SPEC A2:
    - Unicode NFC
    - Strip ZWJ, ZWNJ, ZWSP, BOM
    - Unify quote marks
    - Collapse whitespace
    """
    if not text:
        return ""
    
    nfc_text = unicodedata.normalize("NFC", text)
    cleaned = "".join(ch for ch in nfc_text if ch not in STRIP_CHARS)
    quoted = cleaned.translate(QUOTE_MAP)
    collapsed = re.sub(r"\s+", " ", quoted).strip()
    
    return collapsed
