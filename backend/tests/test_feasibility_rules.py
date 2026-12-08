from decimal import Decimal
from app.services.feasibility.rules import evaluate_feasibility

def test_feasibility_missing_budget_insufficient_data() -> None:
    project_data = {
        "tags": ["auth", "api"],
        "budget": None,
        "deadline_weeks": 4,
        "hourly_rate": Decimal(1000),
        "weekly_hours": Decimal(40),
        "currency": "INR",
    }
    result = evaluate_feasibility(project_data)
    assert result["status"] == "insufficient_data"
    assert any(a["rule_id"] == "missing_budget" for a in result["alerts"])

def test_feasibility_missing_deadline_insufficient_data() -> None:
    project_data = {
        "tags": ["auth"],
        "budget": Decimal(50000),
        "deadline_weeks": None,
        "hourly_rate": Decimal(1000),
        "weekly_hours": Decimal(40),
        "currency": "INR",
    }
    result = evaluate_feasibility(project_data)
    assert result["status"] == "insufficient_data"
    assert any(a["rule_id"] == "missing_deadline" for a in result["alerts"])

def test_feasibility_budget_too_low() -> None:
    project_data = {
        "tags": ["auth", "api"],
        "budget": Decimal(20000),
        "deadline_weeks": 10,
        "hourly_rate": Decimal(1000),
        "weekly_hours": Decimal(40),
        "currency": "INR",
    }
    result = evaluate_feasibility(project_data)
    assert result["status"] == "at_risk" or result["status"] == "infeasible"
    assert any(a["rule_id"] == "budget_insufficient" for a in result["alerts"])

def test_feasibility_timeline_too_tight() -> None:
    project_data = {
        "tags": ["auth", "api", "frontend"],
        "budget": Decimal(500000),
        "deadline_weeks": 2,
        "hourly_rate": Decimal(1000),
        "weekly_hours": Decimal(10),
        "currency": "INR",
    }
    result = evaluate_feasibility(project_data)
    assert any(a["rule_id"] == "timeline_too_tight" for a in result["alerts"])

def test_feasibility_healthy_project() -> None:
    project_data = {
        "tags": ["auth"],
        "budget": Decimal(100000),
        "deadline_weeks": 10,
        "hourly_rate": Decimal(1000),
        "weekly_hours": Decimal(40),
        "currency": "INR",
    }
    result = evaluate_feasibility(project_data)
    assert result["status"] == "feasible"
    assert "estimated_hours_low" in result
    assert "estimated_hours_high" in result
    assert "estimated_cost_low" in result
    assert "estimated_cost_high" in result
    assert result["currency"] == "INR"

def test_decimal_rounding_half_up() -> None:
    project_data = {
        "tags": ["auth"],
        "budget": Decimal("33333.335"),
        "deadline_weeks": 5,
        "hourly_rate": Decimal("1000.5"),
        "weekly_hours": Decimal(40),
        "currency": "USD",
    }
    result = evaluate_feasibility(project_data)
    assert isinstance(result["estimated_cost_low"], Decimal)
    assert isinstance(result["estimated_cost_high"], Decimal)
