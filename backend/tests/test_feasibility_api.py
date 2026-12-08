import pytest
from fastapi.testclient import TestClient
from app.main import create_app
from app.services.feasibility.extraction import extract_feasibility_signals
from tests.fakes import FakeLLMClient

def test_feasibility_api_no_ai() -> None:
    app = create_app()
    client = TestClient(app)
    response = client.post(
        "/api/feasibility",
        json={
            "text": "We need auth and API. Budget is 50000 INR, deadline is 4 weeks.",
            "privacy_mode": "no_ai",
            "hourly_rate": 1000,
            "weekly_hours": 40,
            "currency": "INR"
        }
    )
    assert response.status_code == 200
    data = response.json()
    assert data["privacy"]["ai_used"] is False
    assert "feasibility" in data

@pytest.mark.asyncio
async def test_feasibility_hostile_fake_budget_dropped() -> None:
    fake_llm_json = """
    {
        "budget_raw": "50000 INR",
        "budget_quote": "fabricated budget phrase not in text",
        "deadline_weeks": 4,
        "deadline_quote": "deadline is 4 weeks",
        "tags": ["auth"]
    }
    """
    client = FakeLLMClient([fake_llm_json])
    original_text = "We need auth. Deadline is 4 weeks."
    
    result = await extract_feasibility_signals(
        client=client,
        text=original_text,
        privacy_mode="off",
        hourly_rate=1000,
        weekly_hours=40,
        currency="INR"
    )
    # The fabricated budget quote fails locate_quote -> budget becomes None -> insufficient_data
    assert result["feasibility"]["status"] == "insufficient_data"
    assert any(a["rule_id"] == "missing_budget" for a in result["feasibility"]["alerts"])

@pytest.mark.asyncio
async def test_feasibility_valid_extraction_and_rules() -> None:
    fake_llm_json = """
    {
        "budget_raw": "50000 INR",
        "budget_quote": "50000 INR",
        "deadline_weeks": 4,
        "deadline_quote": "4 weeks",
        "tags": ["auth", "api"]
    }
    """
    client = FakeLLMClient([fake_llm_json])
    original_text = "We need auth and api. Budget is 50000 INR, deadline is 4 weeks."
    
    result = await extract_feasibility_signals(
        client=client,
        text=original_text,
        privacy_mode="off",
        hourly_rate=1000,
        weekly_hours=40,
        currency="INR"
    )
    assert result["feasibility"]["status"] in ("feasible", "at_risk", "infeasible")
    assert result["feasibility"]["estimated_cost_low"] > 0
    assert result["budget_signal"]["quote"] is not None
