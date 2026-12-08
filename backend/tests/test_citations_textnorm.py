import random

from app.services.citations import locate_quote
from app.services.textnorm import normalize_text


def test_quote_too_short() -> None:
    assert locate_quote("Hello world", "H") is None
    assert locate_quote("Hello world", "") is None

def test_paraphrase_none() -> None:
    original = "The quick brown fox jumps over the lazy dog."
    quote = "A fast brown fox leaps across the sleepy canine."
    assert locate_quote(original, quote) is None

def test_one_word_changed_none() -> None:
    original = "The quick brown fox jumps over the lazy dog."
    quote = "The quick brown cat jumps over the lazy dog."
    assert locate_quote(original, quote) is None

def test_extra_words_none() -> None:
    original = "The quick brown fox jumps over the lazy dog."
    quote = "The quick brown fox jumps over the lazy dog and runs away."
    assert locate_quote(original, quote) is None

def test_exact_match() -> None:
    original = "The quick brown fox jumps over the lazy dog."
    quote = "brown fox"
    span = locate_quote(original, quote)
    assert span is not None
    extracted = original[span.cp_start:span.cp_end]
    assert extracted == "brown fox"
    assert span.utf16_start == len("The quick ".encode("utf-16-le")) // 2
    assert span.utf16_end == span.utf16_start + len("brown fox".encode("utf-16-le")) // 2

def test_first_occurrence_wins() -> None:
    original2 = "apple banana apple orange."
    span2 = locate_quote(original2, "apple")
    assert span2 is not None
    assert span2.cp_start == 0

def test_quote_across_newline() -> None:
    original = "Hello world\nThis is a multiline\nquote test."
    quote = "world\nThis is"
    span = locate_quote(original, quote)
    assert span is not None
    assert original[span.cp_start:span.cp_end] == "world\nThis is"

def test_emoji_astral_offsets() -> None:
    original = "Hello 🚀 world 🌍!"
    quote = "🚀 world 🌍"
    span = locate_quote(original, quote)
    assert span is not None
    assert original[span.cp_start:span.cp_end] == "🚀 world 🌍"
    prefix = original[:span.cp_start]
    assert len(prefix.encode("utf-16-le")) // 2 == span.utf16_start

def test_hindi_conjuncts_matras() -> None:
    original = "नमस्ते दुनिया, यह एक परीक्षण है।"
    quote = "दुनिया, यह"
    span = locate_quote(original, quote)
    assert span is not None
    assert original[span.cp_start:span.cp_end] == "दुनिया, यह"

def test_telugu_conjuncts() -> None:
    original = "నమస్కారం ప్రపంచం, ఇది ఒక పరీక్ష."
    quote = "ప్రపంచం, ఇది"
    span = locate_quote(original, quote)
    assert span is not None
    assert original[span.cp_start:span.cp_end] == "ప్రపంచం, ఇది"

def test_zwj_zwnj_normalization() -> None:
    original = "Hello‍world test"
    quote = "Helloworld"
    span = locate_quote(original, quote)
    assert span is not None
    assert span.cp_start == 0
    assert original[span.cp_start:span.cp_end] == "Hello‍world"

def test_hinglish_latin() -> None:
    original = "Bhai app mein ek bug hai jo fix karna padega."
    quote = "app mein ek bug"
    span = locate_quote(original, quote)
    assert span is not None
    assert original[span.cp_start:span.cp_end] == "app mein ek bug"

def test_mixed_script_text() -> None:
    original = "Hello नमस्ते నమస్కారం 🚀 bhai!"
    quote = original[6:26] # "नमस्ते నమస్కారం 🚀"
    span = locate_quote(original, quote)
    assert span is not None
    assert normalize_text(original[span.cp_start:span.cp_end]) == normalize_text(quote)

def test_very_long_input() -> None:
    padding = "Lorem ipsum dolor sit amet. " * 1000
    original = padding + "TARGET_KEYWORD" + padding
    quote = "TARGET_KEYWORD"
    span = locate_quote(original, quote)
    assert span is not None
    assert original[span.cp_start:span.cp_end] == "TARGET_KEYWORD"

def test_quote_marks_unification() -> None:
    original = "He said “Hello world” to everyone."
    quote = 'He said "Hello world"'
    span = locate_quote(original, quote)
    assert span is not None

def test_whitespace_collapse() -> None:
    original = "Hello    world\t\tthis   is\na test."
    quote = "world this is a"
    span = locate_quote(original, quote)
    assert span is not None

def test_case_sensitivity() -> None:
    original = "The Quick Brown Fox"
    quote = "quick brown"
    assert locate_quote(original, quote) is None
    assert locate_quote(original, "Quick Brown") is not None

def test_punctuation_exact() -> None:
    original = "Hello, world!"
    quote = "world!"
    span = locate_quote(original, quote)
    assert span is not None

def test_unicode_normalization_nfc() -> None:
    nfd_str = "école"
    span = locate_quote(nfd_str, "école")
    assert span is not None

def test_bom_stripping() -> None:
    original = "﻿Hello world"
    span = locate_quote(original, "Hello world")
    assert span is not None

def test_multiple_spaces_in_quote() -> None:
    original = "Hello world test"
    span = locate_quote(original, "Hello   world")
    assert span is not None

def test_leading_trailing_whitespace_quote() -> None:
    original = "Hello world test"
    span = locate_quote(original, "  world test  ")
    assert span is not None

def test_tabs_and_newlines_in_original() -> None:
    original = "Line1\r\nLine2\tLine3"
    span = locate_quote(original, "Line2 Line3")
    assert span is not None

def test_consecutive_quotes() -> None:
    original = "test test test"
    span = locate_quote(original, "test test")
    assert span is not None
    assert span.cp_start == 0

def test_quote_at_very_end() -> None:
    original = "Hello world"
    span = locate_quote(original, "world")
    assert span is not None
    assert original[span.cp_start:span.cp_end] == "world"

def test_quote_at_very_beginning() -> None:
    original = "Hello world"
    span = locate_quote(original, "Hello")
    assert span is not None
    assert original[span.cp_start:span.cp_end] == "Hello"

def test_zwnj_matching() -> None:
    original = "foo‌bar"
    span = locate_quote(original, "foobar")
    assert span is not None

def test_zwj_matching() -> None:
    original = "foo‍bar"
    span = locate_quote(original, "foobar")
    assert span is not None

def test_zwsp_matching() -> None:
    original = "foo\u200bbar"
    span = locate_quote(original, "foobar")
    assert span is not None

def test_smart_single_quotes() -> None:
    original = "It’s a test ‘quoted’"
    span1 = locate_quote(original, "It's a test")
    assert span1 is not None

def test_empty_spaces_quote() -> None:
    assert locate_quote("Hello world", "   ") is None

def test_numeric_quote() -> None:
    original = "Order 12345 confirmed"
    span = locate_quote(original, "12345")
    assert span is not None

def test_special_chars_quote() -> None:
    original = "Cost is $100.50 (incl. tax)"
    span = locate_quote(original, "$100.50")
    assert span is not None

def test_property_random_substrings() -> None:
    corpus = (
        "The quick brown 🦊 jumps over 123 lazy dogs! "
        "नमस्ते दुनिया, यह एक परीक्षण है। "
        "నమస్కారం ప్రపంచం, ఇది ఒక పరీక్ష. "
        "Bhai app mein ek bug hai ‍ ‌ ﻿."
    )
    random.seed(42)
    for _ in range(30):
        if len(corpus) < 5:
            continue
        start = random.randint(0, len(corpus) - 3)
        end = random.randint(start + 2, min(start + 20, len(corpus)))
        sub = corpus[start:end]
        stripped_sub = sub.strip()
        if len(stripped_sub) < 2:
            continue
        span = locate_quote(corpus, stripped_sub)
        if span is not None:
            assert normalize_text(stripped_sub) in normalize_text(corpus[span.cp_start:span.cp_end])
