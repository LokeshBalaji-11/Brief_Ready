import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MotionShell } from '@/components/shared/MotionShell';
import { ToastHost } from '@/components/shared/Toast';
import { TooltipProvider } from '@/components/ui/tooltip';
import i18n from '@/i18n';
import { api } from '@/lib/api';
import { WorkspacePage } from '@/pages/WorkspacePage';
import { AnalysisProvider } from '@/store/analysisStore';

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

describe('NegotiationTab', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.restoreAllMocks();
  });

  it('picks items, pastes message, calls POST /api/negotiate, highlights placeholders, shows warnings & copy, and has no send button', async () => {
    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: writeTextMock },
    });

    const analyzedItems = [
      { id: 'scope', title: 'Booking portal', status: 'confirmed', source: 'ai', quote: null },
    ];

    vi.spyOn(api, 'analyze').mockResolvedValueOnce({
      items: analyzedItems,
      brief: { scope: 'Booking portal' },
      questions: [],
      dropped_quotes_count: 0,
      privacy: { mode: 'off', redactions: {}, ai_used: true },
    });

    const negotiateSpy = vi.spyOn(api, 'negotiate').mockResolvedValueOnce({
      variant_1: 'Happy to help! Our rate is [YOUR RATE] and target delivery is [PROPOSED DATE].',
      variant_2: 'We can deliver by [PROPOSED DATE] at [YOUR RATE] for the agreed scope.',
      warnings: ['Unverified rate placeholder present.'],
      privacy: { mode: 'off', redactions: {}, ai_used: true },
    });

    renderWorkspace();

    fireEvent.change(screen.getByLabelText('Original Text'), {
      target: { value: 'Need booking portal' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Analyze' }));
    await screen.findByLabelText('Verification');

    fireEvent.click(screen.getByRole('tab', { name: /Negotiation/i }));

    // Draft-only banner & no send button
    expect(await screen.findByText('Draft only. Nothing is sent.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /send/i })).not.toBeInTheDocument();

    // Pick item and paste client message
    fireEvent.click(screen.getByLabelText('Booking portal'));
    fireEvent.change(screen.getByLabelText('Client message or negotiation target'), {
      target: { value: 'Can you do this for half price by tomorrow?' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Draft replies' }));

    await waitFor(() => {
      expect(negotiateSpy).toHaveBeenCalledWith({
        brief: { scope: 'Booking portal' },
        items: analyzedItems,
        target: 'Can you do this for half price by tomorrow?',
        tone: 'friendly',
        output_language: 'en',
        privacy_mode: 'off',
      });
    });

    // Side-by-side variants + warnings + highlighted placeholders
    expect(await screen.findByText('Variant 1')).toBeInTheDocument();
    expect(screen.getByText('Variant 2')).toBeInTheDocument();
    expect(screen.getByText('Unverified rate placeholder present.')).toBeInTheDocument();

    const placeholders = screen.getAllByTestId('negotiation-placeholder');
    expect(placeholders.map((el) => el.textContent)).toEqual([
      '[YOUR RATE]',
      '[PROPOSED DATE]',
      '[PROPOSED DATE]',
      '[YOUR RATE]',
    ]);

    // Copy variant 1
    const tabpanel = screen.getByRole('tabpanel');
    const copyBtns = within(tabpanel).getAllByRole('button', { name: 'Copy' });
    fireEvent.click(copyBtns[0]);
    await waitFor(() => {
      expect(writeTextMock).toHaveBeenCalledWith(
        'Happy to help! Our rate is [YOUR RATE] and target delivery is [PROPOSED DATE].',
      );
    });
  });

  it('shows designed empty state before generating drafts', async () => {
    renderWorkspace();

    fireEvent.click(screen.getByRole('tab', { name: /Negotiation/i }));
    expect(await screen.findByText('No negotiation drafts yet')).toBeInTheDocument();
  });
});
