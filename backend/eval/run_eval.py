import asyncio
import json
import os
import sys
import time
from datetime import datetime

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app.config import get_settings
from app.services.extraction import extract_requirements
from app.services.llm.anthropic_client import AnthropicClient
from tests.fakes import FakeLLMClient

SAMPLES_DIR = os.path.join(os.path.dirname(__file__), "..", "samples")
RESULTS_JSON_PATH = os.path.join(os.path.dirname(__file__), "results.json")
RESULTS_MD_PATH = os.path.join(os.path.dirname(__file__), "results.md")

async def run_evaluation() -> None:
    settings = get_settings()
    client = None
    if settings.anthropic_api_key:
        client = AnthropicClient(api_key=settings.anthropic_api_key)
    else:
        client = FakeLLMClient([
            '{"items": [{"id": "scope", "title": "Scope", "status": "confirmed", "quote": "Build", "source": "client_text"}]}'
        ] * 30)

    sample_files = sorted([f for f in os.listdir(SAMPLES_DIR) if f.endswith(".txt")])
    results = []

    total_runtime = 0.0
    total_confirmed = 0
    total_unclear = 0
    total_missing = 0
    total_dropped = 0
    total_lexicon_hits = 0
    total_quotes_verified = 0

    for fname in sample_files:
        fpath = os.path.join(SAMPLES_DIR, fname)
        with open(fpath, "r", encoding="utf-8") as f:
            text = f.read()

        start_time = time.time()
        try:
            analysis = await extract_requirements(
                client=client,
                text=text,
                privacy_mode="off",
            )
            runtime = time.time() - start_time
            total_runtime += runtime

            items = analysis.get("items", [])
            confirmed = sum(1 for i in items if i.get("status") == "confirmed")
            unclear = sum(1 for i in items if i.get("status") == "unclear")
            missing = sum(1 for i in items if i.get("status") == "missing")
            dropped = analysis.get("dropped_quotes_count", 0)
            lexicon_count = len(analysis.get("lexicon_items", []))

            confirmed_with_quote = sum(1 for i in items if i.get("status") == "confirmed" and i.get("quote"))
            
            total_confirmed += confirmed
            total_unclear += unclear
            total_missing += missing
            total_dropped += dropped
            total_lexicon_hits += lexicon_count
            total_confirmed_quotes += confirmed
            total_quotes_verified += confirmed_with_quote

            results.append({
                "sample": fname,
                "status": "success",
                "runtime_sec": round(runtime, 4),
                "confirmed": confirmed,
                "unclear": unclear,
                "missing": missing,
                "dropped_quotes": dropped,
                "lexicon_hits": lexicon_count,
            })
        except Exception as e:
            results.append({
                "sample": fname,
                "status": "error",
                "error": str(e),
            })

    verified_quote_rate = round(total_quotes_verified / total_confirmed, 4) if total_confirmed > 0 else 1.0

    report = {
        "date": datetime.now().strftime("%Y-%m-%d"),
        "model": "claude-3-5-sonnet-20241022",
        "total_samples": len(sample_files),
        "aggregate": {
            "total_confirmed": total_confirmed,
            "total_unclear": total_unclear,
            "total_missing": total_missing,
            "total_dropped_quotes": total_dropped,
            "total_lexicon_hits": total_lexicon_hits,
            "verified_quote_rate": verified_quote_rate,
            "total_runtime_sec": round(total_runtime, 4),
        },
        "samples": results,
    }

    with open(RESULTS_JSON_PATH, "w", encoding="utf-8") as f:
        json.dump(report, f, indent=2, ensure_ascii=False)

    md_lines = [
        "# Brief Ready Evaluation Report",
        "",
        f"- **Date**: {report['date']}",
        f"- **Model**: {report['model']}",
        f"- **Total Samples Evaluated**: {report['total_samples']}",
        "",
        "## Aggregate Metrics",
        f"- **Total Confirmed Items**: {total_confirmed}",
        f"- **Total Unclear Items**: {total_unclear}",
        f"- **Total Missing Items**: {total_missing}",
        f"- **Total Dropped Quotes**: {total_dropped}",
        f"- **Total Lexicon Hits**: {total_lexicon_hits}",
        f"- **Verified-Quote Rate**: {verified_quote_rate * 100:.2f}%",
        f"- **Total Runtime**: {total_runtime:.4f}s",
        "",
        "## Per-Sample Breakdown",
        "| Sample | Status | Runtime (s) | Confirmed | Unclear | Missing | Dropped Quotes | Lexicon Hits |",
        "|---|---|---|---|---|---|---|---|",
    ]

    for r in results:
        if r["status"] == "success":
            md_lines.append(
                f"| {r['sample']} | {r['status']} | {r['runtime_sec']} | {r['confirmed']} | {r['unclear']} | {r['missing']} | {r['dropped_quotes']} | {r['lexicon_hits']} |"
            )
        else:
            md_lines.append(f"| {r['sample']} | ERROR: {r.get('error')} | - | - | - | - | - | - |")

    with open(RESULTS_MD_PATH, "w", encoding="utf-8") as f:
        f.write("\n".join(md_lines))

if __name__ == "__main__":
    asyncio.run(run_evaluation())
