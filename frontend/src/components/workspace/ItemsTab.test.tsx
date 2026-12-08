import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MotionShell } from '@/components/shared/MotionShell';
import { ToastHost } from '@/components/shared/Toast';
import i18n from '@/i18n';
import { api } from '@/lib/api';
import { WorkspacePage } from '@/pages/WorkspacePage';
import { AnalysisProvider } from '@/store/analysisStore';

function renderWorkspace() {
  return render(
    <I18nextProvider i18n={i18n}>
      <AnalysisProvider>
        <MotionShell>
          <ToastHost>
            <WorkspacePage />
          </ToastHost>
        </MotionShell>
      </AnalysisProvider>
    </I18nextProvider>,
  );
}

describe('ItemsTab, VerificationCard, and UTF-16 quote highlighting', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.restoreAllMocks();
  });

  it('groups Confirmed / Unclear / Missing items, shows Verification counts, and highlights + scrolls quote on click', async () => {
    const sourceText = '🚀 शिक्षा क्षेत्र के लिए బుకింగ్ పోర్టల్ కావాలి.';
    const quoteTarget = 'బుకింగ్ పోర్టల్';
    const utf16Start = sourceText.indexOf(quoteTarget);
    const utf16End = utf16Start + quoteTarget.length;

    const scrollIntoViewMock = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoViewMock;

    vi.spyOn(api, 'analyze').mockResolvedValueOnce({
      items: [
        {
          id: 'it-1',
          title: 'Booking portal in Telugu',
          note: 'Client requested an online booking portal.',
          status: 'confirmed',
          source: 'ai',
          quote: {
            text: quoteTarget,
            utf16_start: utf16Start,
            utf16_end: utf16End,
          },
        },
        {
          id: 'it-2',
          title: 'Timeline vague',
          status: 'unclear',
          source: 'lexicon',
          quote: null,
        },
        {
          id: 'it-3',
          title: 'Budget not specified',
          status: 'missing',
          source: 'client_answer',
          quote: null,
        },
      ],
      dropped_quotes_count: 2,
      privacy: {
        mode: 'off',
        redactions: {},
        ai_used: true,
      },
    });

    renderWorkspace();

    fireEvent.change(screen.getByLabelText('Original Text'), {
      target: { value: sourceText },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Analyze' }));

    // Verification card shows API counts
    const verification = await screen.findByLabelText('Verification');
    expect(within(verification).getByText('Validated items')).toBeInTheDocument();
    expect(within(verification).getByText('Dropped quotes')).toBeInTheDocument();

    await waitFor(() => {
      expect(within(verification).getByText('3')).toBeInTheDocument();
      expect(within(verification).getByText('2')).toBeInTheDocument();
    });

    // Grouped sections + source tags + notes
    expect(screen.getByRole('region', { name: 'Confirmed' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Unclear' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Missing' })).toBeInTheDocument();

    expect(screen.getByText('AI')).toBeInTheDocument();
    expect(screen.getByText('Lexicon')).toBeInTheDocument();
    expect(screen.getByText('Client answered')).toBeInTheDocument();
    expect(screen.getByText('Client requested an online booking portal.')).toBeInTheDocument();

    // Click item to highlight its quote in the left pane and scroll into view
    const itemButton = screen.getByRole('button', {
      name: /Client requested an online booking portal\./i,
    });
    fireEvent.click(itemButton);

    const verbatim = screen.getByTestId('verbatim-source-text');
    const mark = verbatim.querySelector('mark');
    expect(mark).not.toBeNull();
    expect(mark?.textContent).toBe(quoteTarget);
    expect(mark).toHaveClass('quote-highlight-sweep');
    expect(scrollIntoViewMock).toHaveBeenCalled();
  });
});
