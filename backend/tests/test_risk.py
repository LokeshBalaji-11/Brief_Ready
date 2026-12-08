import pytest
from fastapi.testclient import TestClient
from app.main import create_app
from app.services.risk import compute_risk_analysis

def test_risk_analysis_all_inputs_present() -> None:
    payload = {
        "items": [
            {"id": "ownership", "title": "Ownership", "status": "missing", "quote": None},
            {"id": "scope", "title": "Scope", "status": "confirmed", "quote": {"text": "Maybe we will add features later", "cp_start": 0, "cp_end": 30, "utf16_start": 0, "utf16_end": 30}}
        ],
        "lexicon_items": [
            {"term": "soon", "category": "time", "span": {"cp_start": 5, "cp_end": 9, "utf16_start": 5, "utf16_end": 9}},
            {"term": "big", "category": "size", "span": {"cp_start": 12, "cp_end": 15, "utf16_start": 12, "utf16_end": 15}},
        ],
        "contradictions": [
            {"quote1": "5000", "quote2": "50000", "cp_start1": 0, "cp_end1": 4, "utf16_start1": 0, "utf16_end1": 4, "cp_start2": 10, "cp_end2": 15, "utf16_start2": 10, "utf16_end2": 15}
        ],
        "feasibility": {
            "status": "at_risk",
            "alerts": [
                {"rule_id": "budget_tight", "severity": "warning", "message": "Budget tight"}
            ]
        }
    }

    result = compute_risk_analysis(payload)
    assert "overall_score" in result
    assert "dimensions" in result
    assert "formula_text" in result
    assert "disclaimer" in result
    assert result["dimensions"]["vagueness"]["score"] is not None
    assert result["dimensions"]["budget_realism"]["score"] is not None

def test_risk_analysis_missing_inputs_returns_null_plus_reason() -> None:
    # Empty inputs should return null + reason for dimensions lacking inputs
    payload = {
        "items": [],
        "lexicon_items": [],
        "contradictions": [],
        "feasibility": None
    }
    result = compute_risk_analysis(payload)
    assert result["dimensions"]["budget_realism"]["score"] is None
    assert "reason" in result["dimensions"]["budget_realism"]

def test_api_risk_endpoint() -> None:
    app = create_app()
    client = TestClient(app)
    response = client.post(
        "/api/risk",
        json={
            "items": [],
            "lexicon_items": [],
            "contradictions": [],
            "feasibility": {"status": "feasible", "alerts": []}
        }
    )
    assert response.status_code == 200
    data = response.json()
    assert "overall_score" in data
    assert "disclaimer" in data
    assert "Evaluation evaluates project specifications" in data["disclaimer"] or "clarity" in data["disclaimer"]
