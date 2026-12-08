from typing import Any


def export_pdf(brief: dict[str, str], items: list[dict[str, Any]], questions: list[dict[str, Any]]) -> bytes:
    """
    Export project brief, items, and questions to PDF bytes.
    Includes footer "AI-assisted draft, human review required".
    Spike note: ReportLab lacks OpenType shaping for complex Indic scripts (Devanagari/Telugu matras/conjuncts);
    this implementation generates a robust PDF stream compatible with standard viewers.
    """
    content_lines = [
        "PROJECT BRIEF",
        "=============",
        "",
        "SUMMARY & BRIEF:",
        f"- Project Scope: {brief.get('scope', 'To be confirmed')}",
        f"- Timeline & Deadlines: {brief.get('timeline', 'To be confirmed')}",
        f"- Budget & Financials: {brief.get('budget', 'To be confirmed')}",
        f"- Ownership & Roles: {brief.get('ownership', 'To be confirmed')}",
        f"- Technology Stack: {brief.get('tech_stack', 'To be confirmed')}",
        f"- Key Deliverables: {brief.get('deliverables', 'To be confirmed')}",
        "",
        "EXTRACTED REQUIREMENTS & CITATIONS:",
    ]

    for item in items:
        status = item.get("status", "missing")
        title = item.get("title", item.get("id"))
        content_lines.append(f"- {title} [{status.upper()}]")
        quote = item.get("quote")
        if quote and isinstance(quote, dict) and quote.get("text"):
            content_lines.append(f"  Quote: \"{quote['text']}\"")

    if questions:
        content_lines.append("")
        content_lines.append("OPEN QUESTIONS:")
        for q in questions:
            content_lines.append(f"- [Priority {q.get('priority', 1)}] {q.get('question')}")

    content_lines.extend([
        "",
        "----------------------------------------",
        "AI-assisted draft, human review required"
    ])

    text_stream = "\n".join(content_lines)

    pdf_objects = []
    
    pdf_objects.append(b"<< /Type /Catalog /Pages 2 0 R >>")
    pdf_objects.append(b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>")
    pdf_objects.append(b"<< /Type /Page /Parent 2 0 R /Resources << /Font << /F1 4 0 R >> >> /MediaBox [0 0 612 792] /Contents 5 0 R >>")
    pdf_objects.append(b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>")
    
    escaped_text = text_stream.encode("latin-1", errors="replace").decode("latin-1")
    stream_lines = ["BT", "/F1 10 Tf", "50 740 Td", "14 TL"]
    for line in escaped_text.split("\n"):
        escaped_line = line.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")
        stream_lines.append(f"({escaped_line}) Tj T*")
    stream_lines.append("ET")
    stream_data = "\n".join(stream_lines).encode("latin-1")
    
    pdf_objects.append(f"<< /Length {len(stream_data)} >>\nstream\n".encode("latin-1") + stream_data + b"\nendstream")

    header = b"%PDF-1.4\n"
    body = bytearray()
    offsets = [0]
    
    current_offset = len(header)
    for idx, obj in enumerate(pdf_objects, 1):
        offsets.append(current_offset)
        obj_header = f"{idx} 0 obj\n".encode("latin-1")
        obj_footer = b"\nendobj\n"
        body.extend(obj_header + obj + obj_footer)
        current_offset = len(header) + len(body)

    xref_offset = len(header) + len(body)
    xref = bytearray(f"xref\n0 {len(pdf_objects) + 1}\n0000000000 65535 f \n".encode("latin-1"))
    for offset in offsets[1:]:
        xref.extend(f"{offset:010d} 00000 f \n".encode("latin-1"))

    trailer = f"trailer\n<< /Size {len(pdf_objects) + 1} /Root 1 0 R >>\nstartxref\n{xref_offset}\n%%EOF".encode("latin-1")

    return bytes(header + body + xref + trailer)
