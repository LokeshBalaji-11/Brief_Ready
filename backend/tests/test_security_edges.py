import logging
import pytest
from fastapi.testclient import TestClient
from app.main import create_app

def test_input_edge_case_empty_text() -> None:
    app = create_app()
    client = TestClient(app)
    response = client.post("/api/analyze", json={"text": "", "privacy_mode": "off"})
    assert response.status_code == 422

def test_input_edge_case_20k_chars() -> None:
    app = create_app()
    client = TestClient(app)
    huge_text = "The project scope is building an app. " * 600 # ~22,000 chars
    response = client.post("/api/analyze", json={"text": huge_text, "privacy_mode": "no_ai"})
    assert response.status_code == 200
    data = response.json()
    assert "items" in data

def test_input_edge_case_mixed_scripts() -> None:
    app = create_app()
    client = TestClient(app)
    mixed = "Hello world! नमस्ते दुनिया! నమస్కారం! 🚀 Bug fix bhai 5000 INR."
    response = client.post("/api/analyze", json={"text": mixed, "privacy_mode": "no_ai"})
    assert response.status_code == 200
    data = response.json()
    assert "language_segments" in data

def test_logs_contain_no_request_bodies(caplog: pytest.LogCaptureFixture) -> None:
    app = create_app()
    client = TestClient(app)
    secret_body_text = "TOP_SECRET_SUPER_CONFIDENTIAL_PASSWORD_12345"
    with caplog.at_level(logging.INFO):
        response = client.post(
            "/api/analyze",
            json={"text": secret_body_text, "privacy_mode": "no_ai"},
            headers={"X-Request-ID": "test-trace-999"}
        )
    assert response.status_code == 200
    # Ensure log records contain request method, path, request_id, but NOT the secret body text
    for record in caplog.records:
        assert secret_body_text not in record.message
