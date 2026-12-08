import pytest
from fastapi import HTTPException

from app.services.privacy import prepare_privacy_payload
from app.services.redact import redact_text, restore_quote


def test_redact_email() -> None:
    text = "Contact me at test.user@example.com for details."
    res = redact_text(text, mode="redact")
    assert "[EMAIL_" in res.redacted_text
    assert "test.user@example.com" not in res.redacted_text
    assert res.redactions["email"] == 1

def test_redact_phone_plus91() -> None:
    text = "Call +91 9876543210 or +91-9876543211 now."
    res = redact_text(text, mode="redact")
    assert "[PHONE_" in res.redacted_text
    assert "+91 9876543210" not in res.redacted_text
    assert res.redactions["phone"] >= 2

def test_redact_url() -> None:
    text = "Visit https://example.com/path?query=1 for info."
    res = redact_text(text, mode="redact")
    assert "[URL_" in res.redacted_text
    assert "https://example.com/path" not in res.redacted_text
    assert res.redactions["url"] == 1

def test_redact_upi() -> None:
    text = "Pay via user@upi or merchant@oksbi."
    res = redact_text(text, mode="redact")
    assert "[UPI_" in res.redacted_text
    assert "user@upi" not in res.redacted_text
    assert res.redactions["upi"] >= 2

def test_redact_aadhaar() -> None:
    text = "Aadhaar number is 1234 5678 9012."
    res = redact_text(text, mode="redact")
    assert "[AADHAAR_" in res.redacted_text
    assert "1234 5678 9012" not in res.redacted_text
    assert res.redactions["aadhaar"] == 1

def test_redact_pan() -> None:
    text = "PAN is ABCDE1234F."
    res = redact_text(text, mode="redact")
    assert "[PAN_" in res.redacted_text
    assert "ABCDE1234F" not in res.redacted_text
    assert res.redactions["pan"] == 1

def test_redact_card_16digit() -> None:
    text = "Card is 4111 2222 3333 4444."
    res = redact_text(text, mode="redact")
    assert "[CARD_" in res.redacted_text
    assert "4111 2222 3333 4444" not in res.redacted_text
    assert res.redactions["card"] == 1

def test_round_trip_restoration() -> None:
    text = "Email test@example.com and phone +91 9876543210."
    res = redact_text(text, mode="redact")
    placeholder_quote = "Contact at [EMAIL_1] or [PHONE_1]"
    restored = restore_quote(placeholder_quote, res.mapping)
    assert "test@example.com" in restored
    assert "+91 9876543210" in restored

def test_hindi_telugu_context_pii() -> None:
    text = "मेरा ईमेल test@example.com है और फोन +91 9876543210 है। నా ఈమెయిల్ user@upi."
    res = redact_text(text, mode="redact")
    assert "test@example.com" not in res.redacted_text
    assert "+91 9876543210" not in res.redacted_text
    assert "user@upi" not in res.redacted_text
    assert res.redactions["email"] == 1
    assert res.redactions["phone"] >= 1
    assert res.redactions["upi"] == 1

def test_privacy_mode_off() -> None:
    text = "Email test@example.com"
    payload = prepare_privacy_payload(text, mode="off")
    assert payload["text"] == text
    assert payload["privacy"]["mode"] == "off"
    assert payload["privacy"]["ai_used"] is True

def test_privacy_mode_redact() -> None:
    text = "Email test@example.com"
    payload = prepare_privacy_payload(text, mode="redact")
    assert "test@example.com" not in payload["text"]
    assert payload["privacy"]["mode"] == "redact"
    assert payload["privacy"]["ai_used"] is True
    assert payload["privacy"]["redactions"]["email"] == 1

def test_privacy_mode_no_ai_endpoint() -> None:
    text = "Email test@example.com"
    with pytest.raises(HTTPException) as exc_info:
        prepare_privacy_payload(text, mode="no_ai", require_ai=True)
    assert exc_info.value.status_code == 409
    assert exc_info.value.detail == "PRIVACY_MODE_NO_AI"
