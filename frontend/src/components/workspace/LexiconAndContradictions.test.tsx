import { fireEvent, render, screen } from '@testing-library/react';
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

describe('Lexicon hits, Vague terms list, and Contradictions panel', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.restoreAllMocks();
  });

  it('renders lexicon dotted underline + text tag + focus popover, tab count badges, and dual contradiction highlight', async () => {
    const sourceText = 'Budget is 50k maybe, actually 80k total.';
    const maybeStart = sourceText.indexOf('maybe');
    const c1Start = sourceText.indexOf('50k');
    const c2Start = sourceText.indexOf('80k');

    Element.prototype.scrollIntoView = vi.fn();

    vi.spyOn(api, 'analyze').mockResolvedValueOnce({
      items: [
        {
          id: 'it-1',
          title: 'Budget mentioned',
          status: 'unclear',
          source: 'ai',
          quote: null,
        },
      ],
      dropped_quotes_count: 0,
      lexicon_items: [
        {
          term: 'maybe',
          category: 'uncertainty',
          source: 'lexicon',
          span: {
            utf16_start: maybeStart,
            utf16_end: maybeStart + 5,
          },
        },
      ],
      contradictions: [
        {
          quote1: '50k',
          value1: 50000,
          utf16_start1: c1Start,
          utf16_end1: c1Start + 3,
          quote2: '80k',
          value2: 80000,
          utf16_start2: c2Start,
          utf16_end2: c2Start + 3,
        },
      ],
      privacy: { mode: 'off', redactions: {}, ai_used: true },
    });

    renderWorkspace();

    fireEvent.change(screen.getByLabelText('Original Text'), {
      target: { value: sourceText },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Analyze' }));

    // Tab count badges
    expect(await screen.findByTestId('tab-count-items')).toHaveTextContent('1');
    expect(screen.getByTestId('tab-count-vagueTerms')).toHaveTextContent('1');
    expect(screen.getByTestId('tab-count-contradictions')).toHaveTextContent('1');

    // Lexicon hit in left pane: dotted underline + inline text tag + focusable popover
    const lexHit = screen.getByTestId('lexicon-hit');
    expect(lexHit).toHaveClass('decoration-dotted');
    expect(lexHit).toHaveTextContent('maybe');
    expect(lexHit).toHaveTextContent('vague');

    fireEvent.focus(lexHit);
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Category: uncertainty');

    // Vague terms tab
    fireEvent.click(screen.getByRole('tab', { name: /Vague terms/i }));
    expect(await screen.findByText('“maybe”')).toBeInTheDocument();
    expect(screen.getByText('uncertainty')).toBeInTheDocument();

    // Contradictions tab: shows both quotes and highlights BOTH spans on click
    fireEvent.click(screen.getByRole('tab', { name: /Contradictions/i }));
    const contraBtn = await screen.findByRole('button', { name: /50k/i });
    expect(contraBtn).toHaveTextContent('80k');
    fireEvent.click(contraBtn);

    const verbatim = screen.getByTestId('verbatim-source-text');
    const marks = verbatim.querySelectorAll('mark');
    expect(marks).toHaveLength(2);
    expect(marks[0].textContent).toBe('50k');
    expect(marks[1].textContent).toBe('80k');
  });

  it('shows designed empty states for Vague terms and Contradictions when none exist', async () => {
    renderWorkspace();

    fireEvent.click(screen.getByRole('tab', { name: /Vague terms/i }));
    expect(await screen.findByText('No vague terms detected')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: /Contradictions/i }));
    expect(await screen.findByText('No contradictions detected')).toBeInTheDocument();
  });
});
