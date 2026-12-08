from fastapi.testclient import TestClient

from app.main import create_app


def test_health_check():
    app = create_app()
    client = TestClient(app)
    response = client.get("/api/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "healthy"
    assert "llm_configured" in data

def test_request_id_middleware():
    app = create_app()
    client = TestClient(app)
    response = client.get("/api/health", headers={"X-Request-ID": "test-req-123"})
    assert response.status_code == 200
    assert response.headers.get("X-Request-ID") == "test-req-123"

    response_no_id = client.get("/api/health")
    assert response_no_id.status_code == 200
    assert "X-Request-ID" in response_no_id.headers

def test_error_format_not_found():
    app = create_app()
    client = TestClient(app)
    response = client.get("/api/nonexistent")
    assert response.status_code == 404
    data = response.json()
    assert "type" in data
    assert "title" in data
    assert "status" in data
    assert "detail" in data
    assert "code" in data
    assert "request_id" in data
    assert data["status"] == 404

def test_rate_limit():
    # Configure app with very low rate limit for testing if possible, or test multiple requests
    from app.main import InMemoryRateLimiter, create_app
    app = create_app()
    # Override rate limiter dependency or test InMemoryRateLimiter directly
    limiter = InMemoryRateLimiter(requests_per_minute=2)
    
    from fastapi import Depends
    @app.get("/api/test-limit", dependencies=[Depends(limiter)])
    async def limited_route():
        return {"ok": True}

    client = TestClient(app)
    r1 = client.get("/api/test-limit")
    assert r1.status_code == 200
    r2 = client.get("/api/test-limit")
    assert r2.status_code == 200
    r3 = client.get("/api/test-limit")
    assert r3.status_code == 429
    data = r3.json()
    assert data["code"] == "RATE_LIMIT_EXCEEDED"
    assert "request_id" in data

def test_bad_config_or_validation():
    # Test pydantic validation error formatting
    app = create_app()
    
    from pydantic import BaseModel
    class Model(BaseModel):
        val: int

    @app.post("/api/test-validation")
    async def validate_route(m: Model):
        return m

    client = TestClient(app)
    response = client.post("/api/test-validation", json={"val": "not-an-int"})
    assert response.status_code == 422
    data = response.json()
    assert data["code"] == "VALIDATION_ERROR"
    assert "request_id" in data
    assert "type" in data
    assert "title" in data
