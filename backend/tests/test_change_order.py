from decimal import Decimal
import pytest
from fastapi.testclient import TestClient
from app.main import create_app
from app.services.change_order import compute_change_order
from tests.fakes import FakeLLMClient

def test_change_order_calculations_no_tax() -> None:
    items = [
        {"description": "Additional API endpoint", "hours": 10},
        {"description": "Admin dashboard panel", "hours": 25},
    ]
    rate = Decimal("1500") # 35 hours total * 1500 = 52500
    res = compute_change_order(
        items=items,
        hourly_rate=rate,
        currency="INR",
        tax_percent=None,
        deadline_impact="1 week"
    )
    assert res["subtotal"] == "52500.00"
    assert res["tax"] == "0.00"
    assert res["total"] == "52500.00"
    assert isinstance(res["content_hash"], str)
    assert len(res["content_hash"]) == 64

def test_change_order_with_tax() -> None:
    items = [
        {"description": "Extra feature", "hours": 20},
    ]
    rate = Decimal("100") # 2000 subtotal
    res = compute_change_order(
        items=items,
        hourly_rate=rate,
        currency="USD",
        tax_percent=Decimal("10.0"), # 200 tax
        deadline_impact="3 days"
    )
    assert res["subtotal"] == "2000.00"
    assert res["tax"] == "200.00"
    assert res["total"] == "2200.00"

def test_change_order_zero_items() -> None:
    res = compute_change_order(
        items=[],
        hourly_rate=Decimal("1000"),
        currency="INR",
    )
    assert res["subtotal"] == "0.00"
    assert res["total"] == "0.00"

def test_change_order_huge_values() -> None:
    items = [
        {"description": "Massive scale refactor", "hours": 10000},
    ]
    res = compute_change_order(
        items=items,
        hourly_rate=Decimal("50000"),
        currency="EUR",
        tax_percent=Decimal("20.0"),
    )
    assert res["subtotal"] == "500000000.00"
    assert res["tax"] == "100000000.00"
    assert res["total"] == "600000000.00"

@pytest.mark.asyncio
async def test_api_change_order_endpoint() -> None:
    app = create_app()
    client = TestClient(app)
    fake_email_json = """
    {
        "email_subject": "Change Order Proposal",
        "email_body": "Dear client, please review the scope addition."
    }
    """
    # Test endpoint via TestClient
    response = client.post(
        "/api/change-order",
        json={
            "items": [{"description": "Feature X", "hours": 15}],
            "hourly_rate": 1000.0,
            "currency": "INR",
            "output_language": "en",
            "privacy_mode": "no_ai"
        }
    )
    assert response.status_code == 200
    data = response.json()
    assert "subtotal" in data
    assert "total" in data
    assert "email_draft" in data
    assert "markdown_export" in data
    assert "pdf_export" in data
