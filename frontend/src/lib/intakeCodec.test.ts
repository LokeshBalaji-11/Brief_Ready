import { describe, it, expect, vi } from 'vitest';
import { encodeIntakeFragment, decodeIntakeFragment, IntakeFormPayload } from './intakeCodec';

describe('intakeCodec', () => {
  it('encodes and decodes round trip correctly with English and Indic text', () => {
    const payload: IntakeFormPayload = {
      title: 'Project Intake',
      questions: [
        { item_id: 'budget', question_text: 'What is your budget in INR? (बजट क्या है?)', required: true },
        { item_id: 'timeline', question_text: 'ब्रीफ समय-सीमा क्या है?', required: false },
        { item_id: 'scope', question_text: 'పరిధి వివరాలు తెలపండి', required: true },
      ],
    };

    const encoded = encodeIntakeFragment(payload);
    expect(typeof encoded).toBe('string');
    expect(encoded.length).toBeGreaterThan(0);

    const decoded = decodeIntakeFragment(`#form=${encoded}`);
    expect(decoded).toEqual(payload);
    expect(decoded?.questions[0].question_text).toContain('बजट क्या है?');
    expect(decoded?.questions[2].question_text).toContain('పరిధి వివరాలు');
  });

  it('warns when question count exceeds 12', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const questions = Array.from({ length: 15 }, (_, i) => ({
      item_id: `item-${i}`,
      question_text: `Question ${i + 1}`,
      required: true,
    }));
    const payload: IntakeFormPayload = { questions };

    const encoded = encodeIntakeFragment(payload);
    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining('exceeds recommended cap of 12 questions'),
    );
    warnSpy.mockRestore();

    const decoded = decodeIntakeFragment(encoded);
    expect(decoded?.questions.length).toBe(15);
  });

  it('handles invalid fragment gracefully', () => {
    expect(decodeIntakeFragment('#form=invalid_base64!!!')).toBeNull();
    expect(decodeIntakeFragment('')).toBeNull();
  });
});
