import re
from dataclasses import dataclass, field
from typing import Any


@dataclass
class RedactionResult:
    redacted_text: str
    mapping: dict[str, str] = field(default_factory=dict)
    redactions: dict[str, int] = field(default_factory=dict)

EMAIL_REGEX = re.compile(r'\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b')
UPI_REGEX = re.compile(r'\b[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z]{2,64}\b')
PHONE_REGEX = re.compile(r'(?:\+91[\-\s]?)?[6-9]\d{9}\b|\+91[-\s]?\d{10}\b')
URL_REGEX = re.compile(r'https?://[^\s<>"]+|www\.[^\s<>"]+')
AADHAAR_REGEX = re.compile(r'\b\d{4}\s?\d{4}\s?\d{4}\b')
PAN_REGEX = re.compile(r'\b[A-Z]{5}[0-9]{4}[A-Z]{1}\b')
CARD_REGEX = re.compile(r'\b\d{4}[-\s]?\d{4}[-\s]?\d{4}[-\s]?\d{4}\b')

def redact_text(text: str, mode: str = "redact") -> RedactionResult:
    if mode == "off" or mode == "no_ai" or not text:
        return RedactionResult(redacted_text=text)

    mapping: dict[str, str] = {}
    redaction_counts = {
        "email": 0,
        "phone": 0,
        "url": 0,
        "upi": 0,
        "aadhaar": 0,
        "pan": 0,
        "card": 0,
    }

    current_text = text

    patterns = [
        ("card", CARD_REGEX, "CARD"),
        ("aadhaar", AADHAAR_REGEX, "AADHAAR"),
        ("pan", PAN_REGEX, "PAN"),
        ("phone", PHONE_REGEX, "PHONE"),
        ("email", EMAIL_REGEX, "EMAIL"),
        ("upi", UPI_REGEX, "UPI"),
        ("url", URL_REGEX, "URL"),
    ]

    for ptype, pattern, prefix in patterns:
        def make_repl(p: str, pt: str) -> Any:
            def repl(match: re.Match[str]) -> str:
                original_val = match.group(0)
                redaction_counts[pt] += 1
                idx = redaction_counts[pt]
                placeholder = f"[{p}_{idx}]"
                mapping[placeholder] = original_val
                return placeholder
            return repl

        current_text = pattern.sub(make_repl(prefix, ptype), current_text)

    return RedactionResult(
        redacted_text=current_text,
        mapping=mapping,
        redactions={k: v for k, v in redaction_counts.items() if v > 0}
    )

def restore_quote(quote: str, mapping: dict[str, str]) -> str:
    if not quote or not mapping:
        return quote
    
    restored = quote
    for placeholder, original in mapping.items():
        restored = restored.replace(placeholder, original)
    return restored
