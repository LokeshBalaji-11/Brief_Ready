import pytest
from fastapi.testclient import TestClient
from app.main import create_app
from app.services.baseline import lock_baseline, verify_baseline
from app.services.scope_classifier import classify_scope_drift
from tests.fakes import FakeLLMClient

def test_baseline_lock_and_verify() -> None:
    confirmed_items = [
        {"id": "scope", "title": "Scope", "status": "confirmed", "quote": {"text": "Mobile app"}}
    ]
    locked = lock_baseline(confirmed_items)
    assert "hash" in locked
    assert len(locked["hash"]) == 64

    verification = verify_baseline(locked["hash"], confirmed_items)
    assert verification["valid"] is True

    tampered_items = [
        {"id": "scope", "title": "Scope", "status": "confirmed", "quote": {"text": "Tampered app"}}
    ]
    tamper_ver = verify_baseline(locked["hash"], tampered_items)
    assert tamper_ver["valid"] is False

@pytest.mark.asyncio
async def test_scope_classify_with_quotes() -> None:
    fake_llm_json = """
    {
        "requests": [
            {
                "item": "Add payment gateway",
                "classification": "out",
                "new_quote": "add payment gateway",
                "baseline_quote": "Mobile app"
            }
        ]
    }
    """
    client = FakeLLMClient([fake_llm_json])
    baseline_items = [{"id": "scope", "title": "Scope", "status": "confirmed", "quote": {"text": "Mobile app"}}]
    new_message = "Please add payment gateway integration."

    result = await classify_scope_drift(
        client=client,
        baseline_items=baseline_items,
        new_message=new_message,
        privacy_mode="off"
    )
    assert len(result["requests"]) == 1
    assert result["requests"][0]["classification"] == "out"
    assert result["requests"][0]["new_quote"] is not None
    assert result["requests"][0]["baseline_quote"] is not None
    assert "drift_score" in result

@pytest.mark.asyncio
async def test_scope_classify_hostile_fake_dropped() -> None:
    fake_llm_json = """
    {
        "requests": [
            {
                "item": "Invalid feature",
                "classification": "in",
                "new_quote": "fabricated new quote",
                "baseline_quote": "fabricated baseline quote"
            }
        ]
    }
    """
    client = FakeLLMClient([fake_llm_json])
    baseline_items = [{"id": "scope", "title": "Scope", "status": "confirmed", "quote": {"text": "Mobile app"}}]
    new_message = "Let's build the app."

    result = await classify_scope_drift(
        client=client,
        baseline_items=baseline_items,
        new_message=new_message,
        privacy_mode="off"
    )
    assert result["dropped_quotes_count"] == 2
    assert result["requests"][0]["classification"] == "ambiguous"
    assert result["requests"][0]["new_quote"] is None

def test_api_baseline_and_scope_endpoints() -> None:
    app = create_app()
    client = TestClient(app)
    
    r_lock = client.post("/api/baseline/lock", json={"items": [{"id": "scope", "title": "Scope", "status": "confirmed", "quote": {"text": "App"}}]})
    assert r_lock.status_code == 200
    hash_val = r_lock.json()["hash"]

    r_ver = client.post("/api/baseline/verify", json={"hash": hash_val, "items": [{"id": "scope", "title": "Scope", "status": "confirmed", "quote": {"text": "App"}}]})
    assert r_ver.status_code == 200
    assert r_ver.json()["valid"] is True
