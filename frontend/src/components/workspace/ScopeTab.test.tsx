import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MotionShell } from '@/components/shared/MotionShell';
import { ToastHost } from '@/components/shared/Toast';
import { TooltipProvider } from '@/components/ui/tooltip';
import i18n from '@/i18n';
import { api } from '@/lib/api';
import { WorkspacePage } from '@/pages/WorkspacePage';
import {
  AnalysisProvider,
  BASELINE_STORAGE_KEY,
  SCOPE_DECISIONS_STORAGE_KEY,
} from '@/store/analysisStore';

function renderWorkspace() {
  return render(
    <I18nextProvider i18n={i18n}>
      <AnalysisProvider>
        <MotionShell>
          <TooltipProvider delayDuration={0}>
            <ToastHost>
              <WorkspacePage />
            </ToastHost>
          </TooltipProvider>
        </MotionShell>
      </AnalysisProvider>
    </I18nextProvider>,
  );
}

describe('ScopeTab', () => {
  beforeEach(() => {
    window.localStorage.clear();
    Element.prototype.scrollIntoView = vi.fn();
    vi.restoreAllMocks();
  });

  it('locks confirmed items into a baseline and verifies valid and mismatched states', async () => {
    const sourceText = 'Build booking portal with Stripe payments.';
    const items = [
      {
        id: 'scope-1',
        title: 'Booking portal',
        category: 'scope',
        status: 'confirmed',
        quote: {
          text: 'booking portal',
          cp_start: 6,
          cp_end: 20,
          utf16_start: 6,
          utf16_end: 20,
        },
      },
      {
        id: 'scope-2',
        title: 'Tentative analytics',
        category: 'scope',
        status: 'questionable',
        quote: null,
      },
    ];

    vi.spyOn(api, 'analyze').mockResolvedValueOnce({
      items,
      lexicon_items: [],
      contradictions: [],
      brief: { scope: 'Booking portal' },
      questions: [],
      dropped_quotes_count: 0,
      privacy: { mode: 'off', redactions: {}, ai_used: true },
    });

    const lockSpy = vi.spyOn(api, 'lockBaseline').mockResolvedValueOnce({
      hash: 'sha256:abc123def456',
      canonical_data: [{ id: 'scope-1', title: 'Booking portal', status: 'confirmed' }],
    });

    const verifySpy = vi
      .spyOn(api, 'verifyBaseline')
      .mockResolvedValueOnce({
        valid: true,
        computed_hash: 'sha256:abc123def456',
        expected_hash: 'sha256:abc123def456',
      })
      .mockResolvedValueOnce({
        valid: false,
        computed_hash: 'sha256:different999',
        expected_hash: 'sha256:abc123def456',
      });

    renderWorkspace();

    fireEvent.change(screen.getByLabelText('Original Text'), {
      target: { value: sourceText },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Analyze' }));
    await screen.findByLabelText('Verification');

    fireEvent.click(screen.getByRole('tab', { name: /Scope/i }));

    const lockButton = await screen.findByRole('button', { name: /Lock baseline/i });
    fireEvent.click(lockButton);

    await waitFor(() => {
      expect(lockSpy).toHaveBeenCalledWith({ items: [items[0]] });
      expect(screen.getByText('sha256:abc123def456')).toBeTruthy();
      expect(screen.getByText('Booking portal')).toBeTruthy();
    });

    expect(window.localStorage.getItem(BASELINE_STORAGE_KEY)).toContain('sha256:abc123def456');

    fireEvent.click(screen.getByRole('button', { name: /^Verify$/i }));

    await waitFor(() => {
      expect(verifySpy).toHaveBeenCalledWith({
        hash: 'sha256:abc123def456',
        items: [items[0]],
      });
      expect(screen.getByText(/Baseline verified/i)).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: /^Verify$/i }));

    await waitFor(() => {
      expect(screen.getByText(/Baseline mismatch/i)).toBeTruthy();
    });
  });

  it('classifies a new client message, highlights quotes, persists decision log, and sends Out items to change order', async () => {
    const baselineCalendarText = 'Booking portal includes calendar scheduling';
    const baseStart = baselineCalendarText.indexOf('calendar scheduling');
    const sourceText = 'Build booking portal with Stripe payments.';
    const items = [
      {
        id: 'scope-1',
        title: baselineCalendarText,
        category: 'scope',
        status: 'confirmed',
        quote: null,
      },
    ];

    vi.spyOn(api, 'analyze').mockResolvedValueOnce({
      items,
      lexicon_items: [],
      contradictions: [],
      brief: { scope: 'Booking portal' },
      questions: [],
      dropped_quotes_count: 0,
      privacy: { mode: 'off', redactions: {}, ai_used: true },
    });

    vi.spyOn(api, 'lockBaseline').mockResolvedValueOnce({
      hash: 'sha256:base999',
      canonical_data: [{ id: 'scope-1', title: 'Booking portal', status: 'confirmed' }],
    });

    const newMessage =
      'Keep the booking calendar, clarify dark mode, and also add a mobile iOS app.';
    const calendarStart = newMessage.indexOf('booking calendar');
    const darkModeStart = newMessage.indexOf('dark mode');
    const iosStart = newMessage.indexOf('mobile iOS app');

    const classifySpy = vi.spyOn(api, 'scopeClassify').mockResolvedValueOnce({
      requests: [
        {
          item: 'Booking calendar',
          classification: 'in',
          new_quote: {
            text: 'booking calendar',
            cp_start: calendarStart,
            cp_end: calendarStart + 'booking calendar'.length,
            utf16_start: calendarStart,
            utf16_end: calendarStart + 'booking calendar'.length,
          },
          baseline_quote: {
            text: 'calendar scheduling',
            cp_start: baseStart,
            cp_end: baseStart + 'calendar scheduling'.length,
            utf16_start: baseStart,
            utf16_end: baseStart + 'calendar scheduling'.length,
          },
        },
        {
          item: 'Dark mode styling',
          classification: 'ambiguous',
          new_quote: {
            text: 'dark mode',
            cp_start: darkModeStart,
            cp_end: darkModeStart + 'dark mode'.length,
            utf16_start: darkModeStart,
            utf16_end: darkModeStart + 'dark mode'.length,
          },
          baseline_quote: null,
        },
        {
          item: 'Native iOS app',
          classification: 'out',
          new_quote: {
            text: 'mobile iOS app',
            cp_start: iosStart,
            cp_end: iosStart + 'mobile iOS app'.length,
            utf16_start: iosStart,
            utf16_end: iosStart + 'mobile iOS app'.length,
          },
          baseline_quote: null,
        },
      ],
      dropped_quotes_count: 0,
      drift_score: 42,
      formula_text: 'drift_score = (out * 1.0 + ambiguous * 0.5) / total * 100',
      disclaimer: 'Heuristic scope comparison against locked baseline items.',
      privacy: { mode: 'off', redactions: {}, ai_used: true },
    });

    renderWorkspace();

    fireEvent.change(screen.getByLabelText('Original Text'), {
      target: { value: sourceText },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Analyze' }));
    await screen.findByLabelText('Verification');

    fireEvent.click(screen.getByRole('tab', { name: /Scope/i }));

    fireEvent.click(await screen.findByRole('button', { name: /Lock baseline/i }));
    await waitFor(() => {
      expect(screen.getByText('sha256:base999')).toBeTruthy();
    });

    fireEvent.change(screen.getByLabelText(/New client message/i), {
      target: { value: newMessage },
    });
    fireEvent.click(screen.getByRole('button', { name: /Classify scope/i }));

    await waitFor(() => {
      expect(classifySpy).toHaveBeenCalledWith({
        baseline_items: items,
        new_message: newMessage,
        privacy_mode: 'off',
      });
      expect(screen.getByText('42')).toBeTruthy();
      expect(
        screen.getByText('drift_score = (out * 1.0 + ambiguous * 0.5) / total * 100'),
      ).toBeTruthy();
      expect(
        screen.getByText('Heuristic scope comparison against locked baseline items.'),
      ).toBeTruthy();
    });

    expect(screen.getByText(/^In$/)).toBeTruthy();
    expect(screen.getByText(/^Ambiguous$/)).toBeTruthy();
    expect(screen.getByText(/^Out$/)).toBeTruthy();

    const marks = document.querySelectorAll('mark');
    const markTexts = Array.from(marks).map((el) => el.textContent);
    expect(markTexts).toContain('booking calendar');
    expect(markTexts).toContain('calendar scheduling');
    expect(markTexts).toContain('mobile iOS app');

    // Decision log updates localStorage with decision, note, and timestamp
    fireEvent.click(screen.getByLabelText('Decision log Native iOS app'));
    fireEvent.click(await screen.findByRole('option', { name: /Needs change order/i }));
    fireEvent.change(screen.getByLabelText('Add decision note... Native iOS app'), {
      target: { value: 'Separate phase 2 quote needed' },
    });

    await waitFor(() => {
      const storedRaw = window.localStorage.getItem(SCOPE_DECISIONS_STORAGE_KEY);
      expect(storedRaw).toBeTruthy();
      const parsed = JSON.parse(storedRaw ?? '{}') as Record<
        string,
        { decision: string; note: string; updatedAt: string }
      >;
      const values = Object.values(parsed);
      expect(values.some((entry) => entry.decision === 'needs_change_order')).toBe(true);
      expect(values.some((entry) => entry.note === 'Separate phase 2 quote needed')).toBe(true);
      expect(values.every((entry) => Boolean(entry.updatedAt))).toBe(true);
    });

    // Send Out item to Change Order draft queue
    const changeOrderButtons = screen.getAllByRole('button', { name: /Send to change order/i });
    expect(changeOrderButtons).toHaveLength(1);
    fireEvent.click(changeOrderButtons[0]);

    await waitFor(() => {
      expect(screen.getByText(/Added to Change Order draft queue\./i)).toBeTruthy();
    });
  });
});
