from typing import Any

from fastapi.testclient import TestClient

from app.main import create_app
from app.services.export_markdown import export_markdown
from app.services.export_pdf import export_pdf


def test_export_markdown_generation() -> None:
    brief = {
        "scope": "Building a multilingual app",
        "timeline": "2 weeks",
        "budget": "5000 INR",
        "ownership": "To be confirmed",
        "tech_stack": "Python & React",
        "deliverables": "Source code & docs"
    }
    items: list[dict[str, Any]] = [
        {"id": "scope", "title": "Project Scope", "status": "confirmed", "quote": {"text": "Building a multilingual app", "cp_start": 0, "cp_end": 26, "utf16_start": 0, "utf16_end": 26}, "source": "client_text"}
    ]
    questions: list[dict[str, Any]] = [
        {"item_id": "ownership", "question": "Who owns this project?", "priority": 1}
    ]

    md = export_markdown(brief, items, questions)
    assert "# Project Brief" in md
    assert "Building a multilingual app" in md
    assert "5000 INR" in md
    assert "Who owns this project?" in md
    assert "AI-assisted draft, human review required" in md

def test_export_pdf_generation() -> None:
    brief = {
        "scope": "नमस्ते दुनिया - Multilingual Project",
        "timeline": "3 weeks",
        "budget": "10000 INR",
        "ownership": "Team A",
        "tech_stack": "FastAPI",
        "deliverables": "API backend"
    }
    items: list[dict[str, Any]] = [
        {"id": "scope", "title": "Project Scope", "status": "confirmed", "quote": {"text": "नमस्ते दुनिया", "cp_start": 0, "cp_end": 13, "utf16_start": 0, "utf16_end": 13}, "source": "client_text"}
    ]
    questions: list[dict[str, Any]] = []

    pdf_bytes = export_pdf(brief, items, questions)
    assert isinstance(pdf_bytes, bytes)
    assert len(pdf_bytes) > 0
    assert pdf_bytes.startswith(b"%PDF")

def test_api_export_endpoints() -> None:
    app = create_app()
    client = TestClient(app)
    payload = {
        "brief": {
            "scope": "Test Scope",
            "timeline": "1 week",
            "budget": "To be confirmed",
            "ownership": "To be confirmed",
            "tech_stack": "To be confirmed",
            "deliverables": "To be confirmed"
        },
        "items": [],
        "questions": []
    }
    
    r_md = client.post("/api/export/markdown", json=payload)
    assert r_md.status_code == 200
    assert "AI-assisted draft, human review required" in r_md.text

    r_pdf = client.post("/api/export/pdf", json=payload)
    assert r_pdf.status_code == 200
    assert r_pdf.content.startswith(b"%PDF")
