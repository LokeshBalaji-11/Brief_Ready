import pytest
from fastapi.testclient import TestClient
from app.main import create_app
from app.services.diff import compute_diff, tokenize_indic_text

def test_tokenize_indic_conjuncts() -> None:
    # Devanagari and Telugu conjuncts should keep base chars and combining marks together
    text = "स्वामित्व परीक्षण నమస్కారం"
    tokens = tokenize_indic_text(text)
    assert len(tokens) == 3
    assert tokens[0] == "स्वामित्व"
    assert tokens[1] == "परीक्षण"
    assert tokens[2] == "నమస్కారం"

def test_diff_identical() -> None:
    base = {
        "brief": {"scope": "Mobile app", "budget": "50000 INR"},
        "items": [{"id": "scope", "title": "Scope", "category": "scope", "label": "Mobile app"}]
    }
    target = {
        "brief": {"scope": "Mobile app", "budget": "50000 INR"},
        "items": [{"id": "scope", "title": "Scope", "category": "scope", "label": "Mobile app"}]
    }
    result = compute_diff(base, target)
    assert len(result["added"]) == 0
    assert len(result["removed"]) == 0
    assert len(result["changed"]) == 0
    assert len(result["scope_drift_flags"]) == 0

def test_diff_added_removed_changed() -> None:
    base = {
        "brief": {"scope": "App v1", "budget": "10000 INR"},
        "items": [
            {"id": "scope", "title": "Scope", "category": "scope", "label": "App v1"},
            {"id": "old_feat", "title": "Old", "category": "feature", "label": "Old feature"}
        ]
    }
    target = {
        "brief": {"scope": "App v2", "budget": "10000 INR"},
        "items": [
            {"id": "scope", "title": "Scope", "category": "scope", "label": "App v2 updated"},
            {"id": "new_feat", "title": "New", "category": "feature", "label": "New feature added"}
        ]
    }
    result = compute_diff(base, target)
    assert len(result["removed"]) == 1 # Old feature
    assert len(result["added"]) == 1 # New feature
    assert len(result["changed"]) == 1 # Scope updated

def test_scope_drift_flag() -> None:
    base = {
        "brief": {"scope": "App", "budget": "5000 INR", "deadline": "2 weeks"},
        "items": [
            {"id": "scope", "title": "Scope", "category": "scope", "label": "App"}
        ]
    }
    target = {
        "brief": {"scope": "App with extra AI feature", "budget": "5000 INR", "deadline": "2 weeks"}, # Budget/deadline unchanged
        "items": [
            {"id": "scope", "title": "Scope", "category": "scope", "label": "App with extra AI feature"},
            {"id": "ai", "title": "AI Feature", "category": "deliverables", "label": "AI chatbot integration"}
        ]
    }
    result = compute_diff(base, target)
    assert len(result["scope_drift_flags"]) > 0

def test_api_diff_endpoint() -> None:
    app = create_app()
    client = TestClient(app)
    response = client.post(
        " /api/diff".strip(),
        json={
            "base": {"brief": {"scope": "A"}, "items": []},
            "target": {"brief": {"scope": "B"}, "items": []}
        }
    )
    assert response.status_code == 200
    data = response.json()
    assert "added" in data
    assert "removed" in data
    assert "changed" in data
    assert "scope_drift_flags" in data
