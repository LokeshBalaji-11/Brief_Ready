from fastapi.testclient import TestClient
from app.main import create_app
from app.services.ingest import extract_file_content
from app.services.thread_parser import parse_thread_export

def test_parse_whatsapp_slack_thread() -> None:
    raw_chat = (
        "Alice [10:00 AM]: We need a new mobile app.\n"
        "This is a continuation line of Alice's message.\n"
        "Bob [10:05 AM]: Budget is 50000 INR.\n"
        "नमस्ते दुनिया\n"
        "నమస్కారం"
    )
    messages = parse_thread_export(raw_chat)
    assert len(messages) >= 2
    assert messages[0]["id"] == "m1"
    assert messages[0]["speaker"] == "Alice"
    assert "continuation line" in messages[0]["text"]
    assert messages[1]["speaker"] == "Bob"

def test_ingest_txt_utf8_fallback() -> None:
    content = b"Hello world from TXT test."
    result = extract_file_content(content, "test.txt", "text/plain")
    assert "Hello world" in result["text"]
    assert len(result["pages"]) == 1

def test_ingest_oversized_file() -> None:
    app = create_app()
    client = TestClient(app)
    large_content = b"a" * (6 * 1024 * 1024)
    response = client.post(
        "/api/ingest/file",
        files={"file": ("large.txt", large_content, "text/plain")}
    )
    assert response.status_code in (413, 422)

def test_api_thread_parse() -> None:
    app = create_app()
    client = TestClient(app)
    response = client.post(
        "/api/thread/parse",
        json={"export_text": "Alice: Project scope is defined.\nBob: Sounds good."}
    )
    assert response.status_code == 200
    data = response.json()
    assert "messages" in data
    assert len(data["messages"]) == 2
    assert data["messages"][0]["id"] == "m1"

def test_api_analyze_with_thread() -> None:
    app = create_app()
    client = TestClient(app)
    response = client.post(
        "/api/analyze",
        json={
            "thread": [
                {"id": "m1", "speaker": "Alice", "text": "The project budget is 50000 INR."}
            ],
            "privacy_mode": "no_ai"
        }
    )
    assert response.status_code == 200
    data = response.json()
    assert "items" in data
    assert data["privacy"]["ai_used"] is False
