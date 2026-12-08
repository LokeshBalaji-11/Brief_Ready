import { describe, expect, it } from 'vitest';
import {
  computeWordDiff,
  createSnapshot,
  verifySnapshots,
} from './snapshots';

describe('SHA-256 snapshot verification & tamper detection', () => {
  it('creates an immutable snapshot with SHA-256 and verifies it cleanly', async () => {
    const snap = await createSnapshot({
      originalText: 'Need a booking portal in 4 weeks.',
      items: [{ id: 'scope', title: 'Booking portal', status: 'confirmed' }],
      brief: { scope: 'Booking portal' },
    });

    expect(snap.sha256).toMatch(/^[a-f0-9]{64}$/);
    expect(snap.verified).toBe(true);

    const [reverified] = await verifySnapshots([snap]);
    expect(reverified.verified).toBe(true);
  });

  it('detects tampering when snapshot payload is modified in storage', async () => {
    const snap = await createSnapshot({
      originalText: 'Original budget is ₹50,000.',
      items: [{ id: 'budget', title: '₹50,000', status: 'confirmed' }],
      brief: { budget: '₹50,000' },
    });

    const tampered = {
      ...snap,
      payload: {
        ...snap.payload,
        brief: { budget: '₹5,00,000' },
      },
    };

    const [verified] = await verifySnapshots([tampered]);
    expect(verified.verified).toBe(false);
  });
});

describe('computeWordDiff with Indic (Hindi & Telugu) text', () => {
  it('preserves Devanagari matras and conjuncts in word diff', () => {
    const base = 'हमें बुकिंग पोर्टल चाहिए';
    const target = 'हमें मोबाइल पोर्टल और भुगतान चाहिए';

    const diff = computeWordDiff(base, target);
    expect(diff.filter((d) => d.type === 'removed').map((d) => d.text)).toEqual([
      'बुकिंग',
    ]);
    expect(diff.filter((d) => d.type === 'added').map((d) => d.text)).toEqual([
      'मोबाइल',
      'और',
      'भुगतान',
    ]);
  });

  it('preserves Telugu vowel signs and conjuncts in word diff', () => {
    const base = 'మాకు బుకింగ్ పోర్టల్ కావాలి';
    const target = 'మాకు మొబైల్ పోర్టల్ మరియు పేమెంట్ కావాలి';

    const diff = computeWordDiff(base, target);
    expect(diff.filter((d) => d.type === 'removed').map((d) => d.text)).toEqual([
      'బుకింగ్',
    ]);
    expect(diff.filter((d) => d.type === 'added').map((d) => d.text)).toEqual([
      'మొబైల్',
      'మరియు',
      'పేమెంట్',
    ]);
  });
});
