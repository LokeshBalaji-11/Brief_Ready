import unicodedata
from typing import Any

def tokenize_indic_text(text: str) -> list[str]:
    """
    Tokenize text correctly for Indic (Devanagari, Telugu) and Latin scripts.
    Ensures combining marks (matras, virama) do not split base characters.
    """
    if not text:
        return []
    
    normalized = unicodedata.normalize("NFC", text)
    tokens = []
    current_token = []
    
    for ch in normalized:
        category = unicodedata.category(ch)
        if ch.isalnum() or category in ("Mn", "Mc", "Me") or ord(ch) > 127:
            current_token.append(ch)
        else:
            if current_token:
                tokens.append("".join(current_token))
                current_token = []
                
    if current_token:
        tokens.append("".join(current_token))

    return [t.lower() for t in tokens if t.strip()]

def jaccard_similarity(tokens1: list[str], tokens2: list[str]) -> float:
    s1 = set(tokens1)
    s2 = set(tokens2)
    if not s1 and not s2:
        return 1.0
    intersection = s1.intersection(s2)
    union = s1.union(s2)
    return len(intersection) / len(union) if union else 0.0

def compute_diff(base: dict[str, Any], target: dict[str, Any]) -> dict[str, Any]:
    """
    Compute deterministic word-level and item-level diff between base and target brief/items.
    Includes scope_drift_flags when features/deliverables appear without budget/deadline change.
    """
    base_brief = base.get("brief", {})
    target_brief = target.get("brief", {})
    
    base_items = base.get("items", [])
    target_items = target.get("items", [])

    brief_changes = []
    all_brief_keys = set(base_brief.keys()).union(set(target_brief.keys()))
    for key in sorted(all_brief_keys):
        b_val = base_brief.get(key)
        t_val = target_brief.get(key)
        if b_val != t_val:
            brief_changes.append({
                "field": key,
                "base_value": b_val,
                "target_value": t_val,
            })

    base_item_map = {item.get("id"): item for item in base_items if item.get("id")}
    target_item_map = {item.get("id"): item for item in target_items if item.get("id")}

    matched_base_ids = set()
    matched_target_ids = set()
    added_items = []
    removed_items = []
    changed_items = []

    for b_id, b_item in base_item_map.items():
        if b_id in target_item_map:
            matched_base_ids.add(b_id)
            matched_target_ids.add(b_id)
            t_item = target_item_map[b_id]
            b_label = b_item.get("label", b_item.get("title", ""))
            t_label = t_item.get("label", t_item.get("title", ""))
            if b_label != t_label or b_item.get("status") != t_item.get("status"):
                changed_items.append({
                    "id": b_id,
                    "category": b_item.get("category", "general"),
                    "base_label": b_label,
                    "target_label": t_label,
                })

    unmatched_base = [item for item in base_items if item.get("id") not in matched_base_ids]
    unmatched_target = [item for item in target_items if item.get("id") not in matched_target_ids]

    THRESHOLD = 0.75
    matched_target_indices = set()

    for b_item in unmatched_base:
        b_cat = b_item.get("category", "general")
        b_label = b_item.get("label", b_item.get("title", ""))
        b_tokens = tokenize_indic_text(b_label)

        best_match_idx = -1
        best_sim = -1.0

        for idx, t_item in enumerate(unmatched_target):
            if idx in matched_target_indices:
                continue
            t_cat = t_item.get("category", "general")
            if t_cat != b_cat:
                continue
            
            t_label = t_item.get("label", t_item.get("title", ""))
            t_tokens = tokenize_indic_text(t_label)
            sim = jaccard_similarity(b_tokens, t_tokens)

            if sim > best_sim:
                best_sim = sim
                best_match_idx = idx

        if best_match_idx != -1 and best_sim >= THRESHOLD:
            matched_target_indices.add(best_match_idx)
            t_item = unmatched_target[best_match_idx]
            t_label = t_item.get("label", t_item.get("title", ""))
            changed_items.append({
                "id": b_item.get("id"),
                "category": b_cat,
                "base_label": b_label,
                "target_label": t_label,
                "similarity": round(best_sim, 2),
            })
        else:
            removed_items.append(b_item)

    for idx, t_item in enumerate(unmatched_target):
        if idx not in matched_target_indices:
            added_items.append(t_item)

    scope_drift_flags = []
    budget_changed = any(c["field"] in ("budget", "budget_range") for c in brief_changes)
    deadline_changed = any(c["field"] in ("deadline", "timeline", "deadline_weeks") for c in brief_changes)

    new_feature_count = sum(1 for item in added_items if item.get("category") in ("feature", "deliverables", "scope"))
    if new_feature_count > 0 and not budget_changed and not deadline_changed:
        scope_drift_flags.append({
            "warning": "Scope drift detected: New features or deliverables added without any corresponding budget or timeline change.",
            "added_features_count": new_feature_count,
        })

    return {
        "brief_changes": brief_changes,
        "added": added_items,
        "removed": removed_items,
        "changed": changed_items,
        "scope_drift_flags": scope_drift_flags,
    }
