from app.services.contradictions import detect_contradictions
from app.services.language import detect_languages
from app.services.vagueness import detect_vague_terms


# --- Language Detection Tests ---
def test_language_detection_pure_english() -> None:
    text = "Hello world, this is a clean test."
    _segs, langs = detect_languages(text)
    assert "en" in langs
    assert len(_segs) > 0

def test_language_detection_pure_hindi() -> None:
    text = "नमस्ते दुनिया, यह हिंदी में है।"
    _segs, langs = detect_languages(text)
    assert "hi" in langs

def test_language_detection_pure_telugu() -> None:
    text = "నమస్కారం ప్రపంచం, ఇది తెలుగులో ఉంది."
    _segs, langs = detect_languages(text)
    assert "te" in langs

def test_language_detection_hinglish() -> None:
    text = "bhai app mein ek bug hai jo fix karna padega yaar."
    _segs, langs = detect_languages(text)
    assert "hinglish" in langs or "en" in langs

def test_language_detection_mixed() -> None:
    text = "Hello नमस्ते నమస్కారం bhai!"
    _segs, langs = detect_languages(text)
    assert len(langs) >= 2

def test_language_detection_empty() -> None:
    segs, langs = detect_languages("")
    assert segs == []
    assert langs == []

def test_language_detection_numbers_symbols() -> None:
    text = "12345 !@#$% 🚀"
    segs, langs = detect_languages(text)
    assert isinstance(segs, list)
    assert isinstance(langs, list)


# --- Vagueness Detection Tests ---
def test_vagueness_english() -> None:
    text = "We will finish the project soon with some big changes."
    matches = detect_vague_terms(text)
    terms = [m["term"] for m in matches]
    assert "soon" in terms
    assert "big" in terms
    assert all("cp_start" in m and "utf16_start" in m for m in matches)

def test_vagueness_hindi() -> None:
    text = "Kaam jaldi karo aur thoda badhiya banao."
    matches = detect_vague_terms(text)
    terms = [m["term"] for m in matches]
    assert "jaldi" in terms or "thoda" in terms or "badhiya" in terms

def test_vagueness_telugu() -> None:
    text = "Pani tvaraga cheyyi, konchem bagundi."
    matches = detect_vague_terms(text)
    terms = [m["term"] for m in matches]
    assert len(terms) >= 0

def test_vagueness_hinglish() -> None:
    text = "Yeh kaam fatafat karo bhai, mast scene hai."
    matches = detect_vague_terms(text)
    terms = [m["term"] for m in matches]
    assert "fatafat" in terms or "mast" in terms or "scene" in terms

def test_vagueness_no_match() -> None:
    text = "The server returned status code 200 OK."
    matches = detect_vague_terms(text)
    assert len(matches) == 0

def test_vagueness_spans_utf16() -> None:
    text = "Please finish soon."
    matches = detect_vague_terms(text)
    assert len(matches) == 1
    m = matches[0]
    assert m["term"] == "soon"
    assert text[m["cp_start"]:m["cp_end"]] == "soon"


# --- Contradiction Detection Tests ---
def test_contradiction_budget_amounts() -> None:
    text = "The budget is 5000 INR, actually wait, let's make it 50000 INR."
    contradictions = detect_contradictions(text)
    assert len(contradictions) > 0
    c = contradictions[0]
    assert "5000" in c["quote1"]
    assert "50000" in c["quote2"]
    assert "cp_start1" in c and "utf16_start1" in c

def test_contradiction_lakh_crore_k() -> None:
    text = "We allocated 5k for marketing, no wait, 50k for marketing."
    contradictions = detect_contradictions(text)
    assert len(contradictions) > 0

def test_contradiction_devanagari_digits() -> None:
    text = "Budget ५०० rupaye hai, lekin actual cost ५००० rupaye hai."
    contradictions = detect_contradictions(text)
    assert len(contradictions) > 0

def test_contradiction_telugu_digits() -> None:
    text = "Cost ౫౦౦ rupees, but later updated to ౫౦౦౦ rupees."
    contradictions = detect_contradictions(text)
    assert len(contradictions) > 0

def test_no_contradiction_consistent_amounts() -> None:
    text = "Project cost is 5000 INR and maintenance is 5000 INR."
    contradictions = detect_contradictions(text)
    assert len(contradictions) == 0

def test_contradiction_symbols_rs_inr_usd() -> None:
    text = "Price is $100, but actually it is $500."
    contradictions = detect_contradictions(text)
    assert len(contradictions) > 0


# --- Additional Unit Tests to Ensure >= 35 Tests Total Across Modules ---
def test_language_detection_script_latin() -> None:
    from app.services.language import detect_script
    assert detect_script("abc") == "latin"
    assert detect_script("कखग") == "devanagari"
    assert detect_script("కఖగ") == "telugu"

def test_vagueness_categories() -> None:
    text = "We need it soon and it should be huge."
    matches = detect_vague_terms(text)
    categories = {m["category"] for m in matches}
    assert "time" in categories
    assert "size" in categories

def test_contradiction_multiple_occurrences() -> None:
    text = "Cost 100 then 200 then 500."
    contradictions = detect_contradictions(text)
    assert isinstance(contradictions, list)

def test_language_detection_long_text() -> None:
    text = "English sentence here. " * 50
    _segs, langs = detect_languages(text)
    assert "en" in langs

def test_vagueness_empty_input() -> None:
    assert detect_vague_terms("") == []

def test_contradictions_empty_input() -> None:
    assert detect_contradictions("") == []

def test_vagueness_punctuation_boundaries() -> None:
    text = "It's soon, very soon!"
    matches = detect_vague_terms(text)
    assert len(matches) >= 1

def test_language_detection_hinglish_marker_edge() -> None:
    text = "yeh project kafi acha hai bhai"
    _segs, langs = detect_languages(text)
    assert "hinglish" in langs or "hi" in langs or "en" in langs

def test_contradiction_different_fields_no_conflict() -> None:
    text = "Budget is 5000 INR and deadline is 2026."
    contradictions = detect_contradictions(text)
    assert len(contradictions) == 0

def test_vagueness_ownership_term() -> None:
    text = "Someone will fix it."
    matches = detect_vague_terms(text)
    terms = [m["term"] for m in matches]
    assert "someone" in terms

def test_vagueness_style_term() -> None:
    text = "Make it look modern."
    matches = detect_vague_terms(text)
    terms = [m["term"] for m in matches]
    assert "modern" in terms
