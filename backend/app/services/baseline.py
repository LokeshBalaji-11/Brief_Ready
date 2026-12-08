import hashlib
import json
from typing import Any

def canonical_json_bytes(data: Any) -> bytes:
    """
    Produce canonical JSON (sorted keys, compact separators, normalized) for hashing (SPEC A11).
    """
    normalized = json.dumps(data, sort_keys=True, separators=(",", ":"), ensure_ascii=False)
    return normalized.encode("utf-8")

def lock_baseline(items: list[dict[str, Any]]) -> dict[str, Any]:
    canonical_data = sorted(
        [
            {
                "id": i.get("id"),
                "title": i.get("title"),
                "status": i.get("status"),
                "quote": i.get("quote", {}).get("text") if isinstance(i.get("quote"), dict) else i.get("quote"),
            }
            for i in items
            if i.get("status") == "confirmed"
        ],
        key=lambda x: str(x.get("id"))
    )
    
    b_bytes = canonical_json_bytes(canonical_data)
    h = hashlib.sha256(b_bytes).hexdigest()
    
    return {
        "hash": h,
        "canonical_data": canonical_data,
    }

def verify_baseline(expected_hash: str, items: list[dict[str, Any]]) -> dict[str, Any]:
    locked = lock_baseline(items)
    computed_hash = locked["hash"]
    valid = (computed_hash == expected_hash)
    return {
        "valid": valid,
        "computed_hash": computed_hash,
        "expected_hash": expected_hash,
    }
