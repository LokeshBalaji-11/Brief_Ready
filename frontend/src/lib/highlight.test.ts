import { describe, expect, it } from 'vitest';
import { segmentTextByAnnotations, splitByUtf16Span } from './highlight';

describe('splitByUtf16Span with real UTF-16 offsets', () => {
  it('highlights text after surrogate-pair emoji accurately', () => {
    const text = '🚀 Launch booking portal 👨‍👩‍👧 by Friday';
    const target = 'booking portal';
    const utf16Start = text.indexOf(target);
    const utf16End = utf16Start + target.length;

    // '🚀' is 2 UTF-16 code units + 1 space + 'Launch ' (7) = 10
    expect(utf16Start).toBe(10);
    expect(utf16End).toBe(24);

    const split = splitByUtf16Span(text, utf16Start, utf16End);
    expect(split).toEqual({
      before: '🚀 Launch ',
      match: 'booking portal',
      after: ' 👨‍👩‍👧 by Friday',
    });
  });

  it('highlights Hindi text containing Devanagari conjuncts and matras', () => {
    const text = '🚀 हमें शिक्षा क्षेत्र के लिए ऑनलाइन बुकिंग पोर्टल चाहिए।';
    const target = 'शिक्षा क्षेत्र';
    const utf16Start = text.indexOf(target);
    const utf16End = utf16Start + target.length;

    const split = splitByUtf16Span(text, utf16Start, utf16End);
    expect(split).not.toBeNull();
    expect(split?.match).toBe('शिक्षा क्षेत्र');
    expect(`${split?.before}${split?.match}${split?.after}`).toBe(text);
  });

  it('highlights Telugu text accurately across multi-codepoint clusters', () => {
    const text = 'మా క్లినిక్ కోసం ఆన్‌లైన్ బుకింగ్ పోర్టల్ కావాలి, వచ్చే నెలలోపు.';
    const target = 'బుకింగ్ పోర్టల్';
    const utf16Start = text.indexOf(target);
    const utf16End = utf16Start + target.length;

    const split = splitByUtf16Span(text, utf16Start, utf16End);
    expect(split).not.toBeNull();
    expect(split?.match).toBe('బుకింగ్ పోర్టల్');
    expect(`${split?.before}${split?.match}${split?.after}`).toBe(text);
  });

  it('returns null for empty or invalid ranges', () => {
    expect(splitByUtf16Span('', 0, 5)).toBeNull();
    expect(splitByUtf16Span('hello', 3, 3)).toBeNull();
    expect(splitByUtf16Span('hello', 4, 2)).toBeNull();
  });

  it('segments text with dual contradiction spans and lexicon hits simultaneously', () => {
    const text = 'Budget is 50k maybe, actually 80k total.';
    const s1 = { text: '50k', utf16_start: text.indexOf('50k'), utf16_end: text.indexOf('50k') + 3 };
    const s2 = { text: '80k', utf16_start: text.indexOf('80k'), utf16_end: text.indexOf('80k') + 3 };
    const lex = {
      id: 'lex-0',
      term: 'maybe',
      category: 'uncertainty',
      source: 'lexicon',
      span: {
        text: 'maybe',
        utf16_start: text.indexOf('maybe'),
        utf16_end: text.indexOf('maybe') + 5,
      },
    };

    const segments = segmentTextByAnnotations(text, [s1, s2], [lex]);
    const activeTexts = segments.filter((s) => s.isActive).map((s) => s.text);
    const lexiconTexts = segments.filter((s) => s.lexicon !== null).map((s) => s.text);

    expect(activeTexts).toEqual(['50k', '80k']);
    expect(lexiconTexts).toEqual(['maybe']);
  });
});
