import re
from typing import Any

DEV_DIGITS = str.maketrans("०१२३४५६७८९", "0123456789")
TEL_DIGITS = str.maketrans("౦౧౨౩౪౫౬౭౮౯", "0123456789")

def parse_number_value(num_str: str) -> float | None:
    cleaned = num_str.translate(DEV_DIGITS).translate(TEL_DIGITS)
    cleaned = cleaned.replace(",", "")
    
    multiplier = 1.0
    lower = cleaned.lower()
    if "lakh" in lower or "lac" in lower:
        multiplier = 100000.0
        cleaned = re.sub(r"(lakh|lac)", "", cleaned, flags=re.IGNORECASE)
    elif "crore" in lower:
        multiplier = 10000000.0
        cleaned = re.sub(r"crore", "", cleaned, flags=re.IGNORECASE)
    elif "hazaar" in lower or "thousand" in lower:
        multiplier = 1000.0
        cleaned = re.sub(r"(hazaar|thousand)", "", cleaned, flags=re.IGNORECASE)
    elif lower.endswith("k"):
        multiplier = 1000.0
        cleaned = cleaned[:-1]

    match = re.search(r"(\d+(?:\.\d+)?)", cleaned)
    if not match:
        return None
    try:
        val = float(match.group(1))
        return val * multiplier
    except ValueError:
        return None

def is_year(val: float) -> bool:
    return 1900 <= val <= 2100 and val.is_integer()

def detect_contradictions(text: str) -> list[dict[str, Any]]:
    if not text:
        return []

    number_pattern = r"(?:[\$₹]|Rs\.?|INR|USD)?\s*([0-9०-९౦-౯]+(?:,[0-9०-९౦-౯]{3})*(?:\.\d+)?\s*(?:k|thousand|lakh|lac|crore|hazaar)?)"

    matches = []
    for m in re.finditer(number_pattern, text, re.IGNORECASE):
        raw_num = m.group(1)
        val = parse_number_value(raw_num)
        if val is not None:
            cp_start = m.start()
            cp_end = m.end()
            prefix = text[:cp_start]
            matched_str = text[cp_start:cp_end]
            utf16_start = len(prefix.encode("utf-16-le")) // 2
            utf16_end = utf16_start + len(matched_str.encode("utf-16-le")) // 2

            matches.append({
                "value": val,
                "quote": matched_str.strip(),
                "cp_start": cp_start,
                "cp_end": cp_end,
                "utf16_start": utf16_start,
                "utf16_end": utf16_end,
            })

    if len(matches) < 2:
        return []

    contradictions = []
    for i in range(len(matches)):
        for j in range(i + 1, len(matches)):
            m1 = matches[i]
            m2 = matches[j]
            val1 = float(str(m1["value"]))
            val2 = float(str(m2["value"]))
            if is_year(val1) != is_year(val2):
                continue

            if val1 != val2:
                start1 = int(str(m1["cp_start"]))
                end1 = int(str(m1["cp_end"]))
                start2 = int(str(m2["cp_start"]))
                end2 = int(str(m2["cp_end"]))
                distance = abs(start2 - end1)
                snippet = text[max(0, start1 - 20):min(len(text), end2 + 20)].lower()
                is_contradiction = (
                    distance < 100 or
                    any(kw in snippet for kw in ["actually", "wait", "instead", "no", "lekin", "par", "karo", "cost", "budget"])
                )
                if is_contradiction:
                    contradictions.append({
                        "quote1": m1["quote"],
                        "value1": val1,
                        "cp_start1": start1,
                        "cp_end1": end1,
                        "utf16_start1": m1["utf16_start"],
                        "utf16_end1": m1["utf16_end"],
                        "quote2": m2["quote"],
                        "value2": val2,
                        "cp_start2": start2,
                        "cp_end2": end2,
                        "utf16_start2": m2["utf16_start"],
                        "utf16_end2": m2["utf16_end"],
                    })

    return contradictions
