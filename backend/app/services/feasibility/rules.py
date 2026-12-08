import json
import os
from decimal import ROUND_HALF_UP, Decimal
from typing import Any

EFFORT_TABLE_PATH = os.path.join(
    os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(__file__)))),
    "data",
    "effort_table.json"
)

def load_effort_table() -> dict[str, dict[str, int]]:
    try:
        if os.path.exists(EFFORT_TABLE_PATH):
            with open(EFFORT_TABLE_PATH, "r", encoding="utf-8") as f:
                data = json.load(f)
                if isinstance(data, dict):
                    return {str(k): {"low_hours": int(v.get("low_hours", 25)), "high_hours": int(v.get("high_hours", 50))} for k, v in data.items() if isinstance(v, dict)}
    except Exception:
        pass
    return {
        "default": {"low_hours": 25, "high_hours": 50}
    }

EFFORT_TABLE = load_effort_table()

def evaluate_feasibility(project_data: dict[str, Any]) -> dict[str, Any]:
    """
    Evaluate project feasibility deterministically using effort table and Decimal arithmetic (SPEC A9, I3, I9).
    """
    tags = project_data.get("tags", [])
    budget = project_data.get("budget")
    deadline_weeks = project_data.get("deadline_weeks")
    hourly_rate = Decimal(str(project_data.get("hourly_rate", "1000")))
    weekly_hours = Decimal(str(project_data.get("weekly_hours", "40")))
    currency = project_data.get("currency", "INR")

    alerts = []
    
    if budget is None or budget == "":
        alerts.append({
            "rule_id": "missing_budget",
            "severity": "error",
            "message": "Budget is missing or not specified; cannot evaluate financial feasibility.",
            "evidence": {"budget": budget}
        })

    if deadline_weeks is None or deadline_weeks == "":
        alerts.append({
            "rule_id": "missing_deadline",
            "severity": "error",
            "message": "Deadline is missing or not specified; cannot evaluate timeline feasibility.",
            "evidence": {"deadline_weeks": deadline_weeks}
        })

    if alerts:
        return {
            "status": "insufficient_data",
            "estimated_hours_low": Decimal("0"),
            "estimated_hours_high": Decimal("0"),
            "estimated_cost_low": Decimal("0"),
            "estimated_cost_high": Decimal("0"),
            "currency": currency,
            "alerts": alerts,
        }

    total_low_hours = Decimal("0")
    total_high_hours = Decimal("0")

    if not tags:
        tags = ["default"]

    for tag in tags:
        t_key = tag.lower()
        entry = EFFORT_TABLE.get(t_key, EFFORT_TABLE.get("default", {"low_hours": 25, "high_hours": 50}))
        total_low_hours += Decimal(str(entry["low_hours"]))
        total_high_hours += Decimal(str(entry["high_hours"]))

    est_cost_low = (total_low_hours * hourly_rate).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    est_cost_high = (total_high_hours * hourly_rate).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)

    req_weeks_high = (total_high_hours / weekly_hours).quantize(Decimal("0.1"), rounding=ROUND_HALF_UP)

    budget_dec = Decimal(str(budget))
    deadline_dec = Decimal(str(deadline_weeks))

    status_val = "feasible"

    if budget_dec < est_cost_low:
        status_val = "infeasible"
        alerts.append({
            "rule_id": "budget_insufficient",
            "severity": "error",
            "message": f"Budget ({budget_dec} {currency}) is lower than estimated minimum cost ({est_cost_low} {currency}).",
            "evidence": {"budget": str(budget_dec), "estimated_cost_low": str(est_cost_low)}
        })
    elif budget_dec < est_cost_high:
        status_val = "at_risk"
        alerts.append({
            "rule_id": "budget_tight",
            "severity": "warning",
            "message": f"Budget ({budget_dec} {currency}) falls within estimated cost range ({est_cost_low} - {est_cost_high} {currency}).",
            "evidence": {"budget": str(budget_dec), "estimated_cost_high": str(est_cost_high)}
        })

    if deadline_dec < req_weeks_high:
        if status_val == "feasible":
            status_val = "at_risk"
        alerts.append({
            "rule_id": "timeline_too_tight",
            "severity": "warning",
            "message": f"Deadline ({deadline_dec} weeks) is tighter than estimated required time ({req_weeks_high} weeks at {weekly_hours} hrs/week).",
            "evidence": {"deadline_weeks": str(deadline_dec), "required_weeks": str(req_weeks_high)}
        })

    return {
        "status": status_val,
        "estimated_hours_low": total_low_hours,
        "estimated_hours_high": total_high_hours,
        "estimated_cost_low": est_cost_low,
        "estimated_cost_high": est_cost_high,
        "currency": currency,
        "alerts": alerts,
    }
