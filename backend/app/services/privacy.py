from typing import Any

from fastapi import HTTPException, status

from app.services.redact import redact_text


def prepare_privacy_payload(text: str, mode: str = "off", require_ai: bool = True) -> dict[str, Any]:
    """
    Prepare text and privacy metadata according to SPEC A4.
    Modes: off | redact | no_ai
    """
    if mode == "no_ai":
        if require_ai:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="PRIVACY_MODE_NO_AI",
            )
        return {
            "text": text,
            "mapping": {},
            "privacy": {
                "mode": "no_ai",
                "redactions": {},
                "ai_used": False,
            }
        }

    if mode == "redact":
        res = redact_text(text, mode="redact")
        return {
            "text": res.redacted_text,
            "mapping": res.mapping,
            "privacy": {
                "mode": "redact",
                "redactions": res.redactions,
                "ai_used": True,
            }
        }

    return {
        "text": text,
        "mapping": {},
        "privacy": {
            "mode": "off",
            "redactions": {},
            "ai_used": True,
        }
    }
