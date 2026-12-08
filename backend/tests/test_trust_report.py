from fastapi.testclient import TestClient
from app.main import create_app

def test_trust_report_endpoint() -> None:
    app = create_app()
    client = TestClient(app)
    response = client.get("/api/trust-report")
    assert response.status_code == 200
    assert "Brief Ready Evaluation Report" in response.text
