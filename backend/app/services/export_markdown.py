from typing import Any


def export_markdown(brief: dict[str, str], items: list[dict[str, Any]], questions: list[dict[str, Any]]) -> str:
    lines = [
        "# Project Brief",
        "",
        "## Summary & Brief",
        f"- **Project Scope**: {brief.get('scope', 'To be confirmed')}",
        f"- **Timeline & Deadlines**: {brief.get('timeline', 'To be confirmed')}",
        f"- **Budget & Financials**: {brief.get('budget', 'To be confirmed')}",
        f"- **Ownership & Roles**: {brief.get('ownership', 'To be confirmed')}",
        f"- **Technology Stack**: {brief.get('tech_stack', 'To be confirmed')}",
        f"- **Key Deliverables**: {brief.get('deliverables', 'To be confirmed')}",
        "",
        "## Extracted Requirements & Citations",
    ]

    for item in items:
        status_icon = "✅" if item.get("status") == "confirmed" else ("⚠️" if item.get("status") == "unclear" else "❌")
        lines.append(f"### {item.get('title', item.get('id'))} ({status_icon} {item.get('status')})")
        quote = item.get("quote")
        if quote and isinstance(quote, dict) and quote.get("text"):
            lines.append(f"> \"{quote['text']}\"")
        lines.append("")

    if questions:
        lines.append("## Open Questions")
        for q in questions:
            lines.append(f"- **[Priority {q.get('priority', 1)}] ({q.get('item_id', 'general')})**: {q.get('question')}")
        lines.append("")

    lines.extend([
        "---",
        "*AI-assisted draft, human review required*"
    ])

    return "\n".join(lines)
