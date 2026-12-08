import json
import os
from typing import Any

RISK_FORMULA_PATH = os.path.join(
    os.path.dirname(os.path.dirname(os.path.dirname(__file__))),
    "data",
    "risk_formula.json"
)

def load_risk_formula() -> dict[str, Any]:
    try:
        if os.path.exists(RISK_FORMULA_PATH):
            with open(RISK_FORMULA_PATH, "r", encoding="utf-8") as f:
                return json.load(f)
    except Exception:
        pass
    return {
        "weights": {
            "vagueness": 0.20,
            "budget_realism": 0.25,
            "deadline_pressure": 0.25,
            "ownership_gaps": 0.15,
            "change_prone_wording": 0.10,
            "contradictions": 0.05
        },
        "formulas": {},
        "disclaimer": "Risk scoring evaluates project specifications and requirements clarity, not personal capabilities or performance."
    }

RISK_CONFIG = load_risk_formula()

def compute_risk_analysis(payload: dict[str, Any]) -> dict[str, Any]:
    """
    Compute deterministic risk analysis across 6 dimensions from already-verified items (SPEC A8, I3, I9).
    No LLM call; works in every privacy mode.
    """
    items = payload.get("items", [])
    lexicon_items = payload.get("lexicon_items", [])
    contradictions = payload.get("contradictions", [])
    feasibility = payload.get("feasibility")

    weights = RISK_CONFIG.get("weights", {
        "vagueness": 0.20,
        "budget_realism": 0.25,
        "deadline_pressure": 0.25,
        "ownership_gaps": 0.15,
        "change_prone_wording": 0.10,
        "contradictions": 0.05
    })
    disclaimer = RISK_CONFIG.get("disclaimer", "Risk scoring evaluates project specifications and requirements clarity, not personal capabilities or performance.")

    dimensions = {}

    # 1. Vagueness
    if lexicon_items is not None:
        count = len(lexicon_items)
        score = min(100, count * 20)
        evidence = [
            {
                "quote": li.get("term"),
                "span": li.get("span")
            } for li in lexicon_items if li.get("span")
        ]
        dimensions["vagueness"] = {
            "score": score,
            "evidence": evidence,
            "reason": f"Evaluated based on {count} vague terms identified in the text."
        }
    else:
        dimensions["vagueness"] = {
            "score": None,
            "evidence": [],
            "reason": "Lexicon analysis data missing."
        }

    # 2. Budget Realism
    if feasibility is not None and isinstance(feasibility, dict):
        feas_status = feasibility.get("status")
        if feas_status == "infeasible":
            score = 100
        elif feas_status == "at_risk":
            score = 50
        elif feas_status == "feasible":
            score = 0
        else:
            score = 50

        evidence = []
        for alert in feasibility.get("alerts", []):
            if "budget" in alert.get("rule_id", ""):
                evidence.append({"quote": alert.get("message"), "span": None})

        dimensions["budget_realism"] = {
            "score": score,
            "evidence": evidence,
            "reason": f"Evaluated based on feasibility status: {feas_status}."
        }
    else:
        dimensions["budget_realism"] = {
            "score": None,
            "evidence": [],
            "reason": "Feasibility data missing."
        }

    # 3. Deadline Pressure
    if feasibility is not None and isinstance(feasibility, dict):
        feas_status = feasibility.get("status")
        if feas_status in ("at_risk", "infeasible"):
            score = 90
        else:
            score = 10

        evidence = []
        for alert in feasibility.get("alerts", []):
            if "timeline" in alert.get("rule_id", ""):
                evidence.append({"quote": alert.get("message"), "span": None})

        dimensions["deadline_pressure"] = {
            "score": score,
            "evidence": evidence,
            "reason": f"Evaluated based on feasibility status and timeline constraints."
        }
    else:
        dimensions["deadline_pressure"] = {
            "score": None,
            "evidence": [],
            "reason": "Feasibility data missing."
        }

    # 4. Ownership Gaps
    ownership_item = next((i for i in items if i.get("id") == "ownership"), None)
    if ownership_item is not None:
        is_confirmed = ownership_item.get("status") == "confirmed"
        score = 0 if is_confirmed else 80
        evidence = []
        if ownership_item.get("quote"):
            evidence.append({
                "quote": ownership_item["quote"].get("text"),
                "span": {
                    "cp_start": ownership_item["quote"].get("cp_start"),
                    "cp_end": ownership_item["quote"].get("cp_end"),
                    "utf16_start": ownership_item["quote"].get("utf16_start"),
                    "utf16_end": ownership_item["quote"].get("utf16_end"),
                }
            })
        dimensions["ownership_gaps"] = {
            "score": score,
            "evidence": evidence,
            "reason": f"Ownership item status is {ownership_item.get('status')}."
        }
    else:
        dimensions["ownership_gaps"] = {
            "score": None,
            "evidence": [],
            "reason": "Ownership item missing from checklist."
        }

    # 5. Change-Prone Wording
    change_keywords = ["maybe", "later", "flexible", "change", "optional", "might", "perhaps"]
    change_hits = []
    for item in items:
        q = item.get("quote")
        if q and isinstance(q, dict) and q.get("text"):
            txt_lower = q["text"].lower()
            for kw in change_keywords:
                if kw in txt_lower:
                    change_hits.append(q)
                    break

    if items is not None:
        score = min(100, len(change_hits) * 35)
        evidence = [
            {
                "quote": q.get("text"),
                "span": {
                    "cp_start": q.get("cp_start"),
                    "cp_end": q.get("cp_end"),
                    "utf16_start": q.get("utf16_start"),
                    "utf16_end": q.get("utf16_end"),
                }
            } for q in change_hits if q.get("cp_start") is not None
        ]
        dimensions["change_prone_wording"] = {
            "score": score,
            "evidence": evidence,
            "reason": f"Found {len(change_hits)} change-prone phrasing instances."
        }
    else:
        dimensions["change_prone_wording"] = {
            "score": None,
            "evidence": [],
            "reason": "Checklist items missing."
        }

    # 6. Contradictions
    if contradictions is not None:
        c_count = len(contradictions)
        score = min(100, c_count * 50)
        evidence = [
            {
                "quote": f"{c.get('quote1')} vs {c.get('quote2')}",
                "span": {
                    "cp_start": c.get("cp_start1"),
                    "cp_end": c.get("cp_end2"),
                    "utf16_start": c.get("utf16_start1"),
                    "utf16_end": c.get("utf16_end2"),
                }
            } for c in contradictions
        ]
        dimensions["contradictions"] = {
            "score": score,
            "evidence": evidence,
            "reason": f"Identified {c_count} contradictions in the text."
        }
    else:
        dimensions["contradictions"] = {
            "score": None,
            "evidence": [],
            "reason": "Contradiction data missing."
        }

    total_weight = 0.0
    weighted_sum = 0.0
    for dim_name, dim_data in dimensions.items():
        s = dim_data.get("score")
        w = weights.get(dim_name, 0.0)
        if s is not None:
            weighted_sum += float(s) * w
            total_weight += w

    overall_score = round(weighted_sum / total_weight, 2) if total_weight > 0 else 0.0

    formula_text = "overall_score = sum(dimension_score * weight) / sum(weights) for active dimensions."

    return {
        "overall_score": overall_score,
        "dimensions": dimensions,
        "formula_text": formula_text,
        "disclaimer": disclaimer,
    }
