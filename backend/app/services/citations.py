import unicodedata

from pydantic import BaseModel

from app.services.textnorm import QUOTE_MAP, STRIP_CHARS, normalize_text


class Span(BaseModel):
    cp_start: int
    cp_end: int
    utf16_start: int
    utf16_end: int

def locate_quote(original: str, quote: str) -> Span | None:
    """
    Locate quote in original text and return Span with code point and UTF-16 offsets.
    Matching rules (SPEC A2):
    - NFC
    - Strip ZWJ, ZWNJ, ZWSP, BOM
    - Collapse whitespace
    - Unify quote marks
    - Reject quotes under 2 chars
    - First occurrence wins
    """
    if not original or not quote or len(quote) < 2:
        return None

    norm_quote = normalize_text(quote)
    if not norm_quote or len(norm_quote) < 2:
        return None

    nfc_orig = unicodedata.normalize("NFC", original)
    
    norm_chars: list[str] = []
    orig_indices: list[tuple[int, int]] = []
    
    i = 0
    n = len(nfc_orig)
    while i < n:
        ch = nfc_orig[i]
        if ch in STRIP_CHARS:
            i += 1
            continue
        
        if ch.isspace():
            start_i = i
            while i < n and nfc_orig[i].isspace():
                i += 1
            end_i = i
            norm_chars.append(" ")
            orig_indices.append((start_i, end_i))
        else:
            mapped_ch = ch.translate(QUOTE_MAP)
            norm_chars.append(mapped_ch)
            orig_indices.append((i, i + 1))
            i += 1

    norm_original = "".join(norm_chars)

    norm_start = norm_original.find(norm_quote)
    if norm_start == -1:
        return None

    norm_end = norm_start + len(norm_quote)

    orig_start = orig_indices[norm_start][0]
    orig_end = orig_indices[norm_end - 1][1]

    prefix = original[:orig_start]
    matched_str = original[orig_start:orig_end]
    
    utf16_start = len(prefix.encode("utf-16-le")) // 2
    utf16_end = utf16_start + len(matched_str.encode("utf-16-le")) // 2

    return Span(
        cp_start=orig_start,
        cp_end=orig_end,
        utf16_start=utf16_start,
        utf16_end=utf16_end,
    )
