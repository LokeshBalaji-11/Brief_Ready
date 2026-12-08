import re
from typing import Any

def parse_thread_export(export_text: str) -> list[dict[str, Any]]:
    """
    Parse pasted WhatsApp/Slack-style export into messages with ids m1..mN and speakers (SPEC A6).
    Unparsed lines attach to the previous message.
    """
    if not export_text or not export_text.strip():
        return []

    lines = export_text.splitlines()
    messages: list[dict[str, Any]] = []
    current_speaker = "Unknown"
    current_text_lines: list[str] = []
    msg_counter = 1

    whatsapp_pattern = re.compile(r"^(?:\[[\d\/\.\:\,\s\-]+\])?\s*([^:\-\[\]]+):\s*(.*)$")
    slack_pattern = re.compile(r"^([^\s\[\]]+)(?:\s*\[[^\]]+\])?:\s*(.*)$")

    def flush_current() -> None:
        nonlocal msg_counter, current_speaker, current_text_lines
        if current_text_lines or current_speaker != "Unknown":
            msg_text = "\n".join(current_text_lines).strip()
            if msg_text or current_speaker != "Unknown":
                messages.append({
                    "id": f"m{msg_counter}",
                    "speaker": current_speaker.strip(),
                    "text": msg_text,
                })
                msg_counter += 1
        current_text_lines = []

    for line in lines:
        stripped = line.strip()
        if not stripped:
            if current_text_lines:
                current_text_lines.append("")
            continue

        match = whatsapp_pattern.match(stripped) or slack_pattern.match(stripped)
        if match and len(match.groups()) >= 2:
            speaker = match.group(1).strip()
            text_part = match.group(2).strip()
            
            if len(speaker) <= 30 and not speaker.startswith("http"):
                flush_current()
                current_speaker = speaker
                if text_part:
                    current_text_lines = [text_part]
                else:
                    current_text_lines = []
                continue

        if messages or current_speaker != "Unknown":
            current_text_lines.append(stripped)
        else:
            current_speaker = "User"
            current_text_lines.append(stripped)

    flush_current()

    if not messages and export_text.strip():
        messages.append({
            "id": "m1",
            "speaker": "User",
            "text": export_text.strip(),
        })

    return messages
