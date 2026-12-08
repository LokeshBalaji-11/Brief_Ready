import pytest
from fastapi.testclient import TestClient
from app.main import create_app
from app.services.negotiate import generate_negotiation_variants
from tests.fakes import FakeLLMClient

def test_negotiate_api_no_ai() -> None:
    app = create_app()
    client = TestClient(app)
    response = client.post(
        "/api/negotiate",
        json={
            "brief": {"scope": "Mobile app"},
            "items": [],
            "target": "Can you lower the price?",
            "tone": "friendly",
            "output_language": "en",
            "privacy_mode": "no_ai"
        }
    )
    assert response.status_code == 200
    data = response.json()
    assert "variant_1" in data
    assert "variant_2" in data
    assert data["privacy"]["ai_used"] is False

@pytest.mark.asyncio
async def test_negotiate_hostile_fake_invented_price_flagged() -> None:
    # LLM hallucinates an unauthorized price "50000 INR" not in confirmed items or target text
    fake_llm_json = """
    {
        "variant_1": "We can do this for 50000 INR by [PROPOSED DATE].",
        "variant_2": "Our rate is [YOUR RATE] and deadline is [PROPOSED DATE]."
    }
    """
    client = FakeLLMClient([fake_llm_json])
    source_text = "Can you lower the price? Scope is mobile app."
    
    result = await generate_negotiation_variants(
        client=client,
        brief={"scope": "Mobile app"},
        items=[],
        target=source_text,
        tone="firm",
        output_language="en",
        privacy_mode="off"
    )
    # Post-check should catch "50000" or unauthorized numbers/amounts and put them in warnings
    assert len(result["warnings"]) > 0

@pytest.mark.asyncio
async def test_negotiate_multilingual_hindi_telugu_hinglish() -> None:
    fake_llm_json = """
    {
        "variant_1": "नमस्ते! Our rate is [YOUR RATE] and deadline [PROPOSED DATE].",
        "variant_2": "నమస్కారం! Rate [YOUR RATE], date [PROPOSED DATE]."
    }
    """
    client = FakeLLMClient([fake_llm_json])
    result = await generate_negotiation_variants(
        client=client,
        brief={"scope": "App"},
        items=[],
        target="Bhai price kam karo yaar",
        tone="friendly",
        output_language="hi",
        privacy_mode="off"
    )
    assert "नमस्ते" in result["variant_1"]
    assert "నమస్కారం" in result["variant_2"]
    assert len(result["warnings"]) == 0
