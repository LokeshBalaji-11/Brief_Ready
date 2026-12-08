import { fireEvent, render, screen, waitFor } from '@testing-library/react';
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

describe('RiskTab', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.restoreAllMocks();
  });

  it('calls POST /api/risk, renders 0-100 gauge + label, dimension bars, null dimension reason, evidence highlight, formula & disclaimer', async () => {
    const sourceText = 'Need booking portal maybe by next month.';
    const maybeStart = sourceText.indexOf('maybe');

    Element.prototype.scrollIntoView = vi.fn();

    const items = [{ id: 'scope', title: 'Booking portal', status: 'confirmed', quote: null }];
    const lexiconItems = [
      {
        term: 'maybe',
        category: 'uncertainty',
        source: 'lexicon',
        span: { utf16_start: maybeStart, utf16_end: maybeStart + 5 },
      },
    ];
    const contradictions: Record<string, unknown>[] = [];

    vi.spyOn(api, 'analyze').mockResolvedValueOnce({
      items,
      lexicon_items: lexiconItems,
      contradictions,
      brief: { scope: 'Booking portal' },
      questions: [],
      dropped_quotes_count: 0,
      privacy: { mode: 'off', redactions: {}, ai_used: true },
    });

    const riskSpy = vi.spyOn(api, 'risk').mockResolvedValueOnce({
      overall_score: 55,
      dimensions: {
        vagueness: {
          score: 20,
          evidence: [
            {
              quote: 'maybe',
              span: { utf16_start: maybeStart, utf16_end: maybeStart + 5 },
            },
          ],
          reason: 'Evaluated based on 1 vague terms identified in the text.',
        },
        budget_realism: {
          score: null,
          evidence: [],
          reason: 'Feasibility data missing.',
        },
      },
      formula_text: 'overall_score = sum(dimension_score * weight) / sum(weights) for active dimensions.',
      disclaimer:
        'Risk scoring evaluates project specifications and requirements clarity, not personal capabilities or performance.',
    });

    renderWorkspace();

    fireEvent.change(screen.getByLabelText('Original Text'), {
      target: { value: sourceText },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Analyze' }));
    await screen.findByLabelText('Verification');

    fireEvent.click(screen.getByRole('tab', { name: /Risk/i }));

    // Note: "This scores the request, not the person."
    expect(
      await screen.findByText('This scores the request, not the person.'),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Run risk check' }));

    await waitFor(() => {
      expect(riskSpy).toHaveBeenCalledWith({
        items,
        lexicon_items: lexiconItems,
        contradictions,
        feasibility: null,
      });
    });

    // Gauge + label + dimension scores + null dimension reason + formula + disclaimer
    expect(await screen.findByText('Elevated risk')).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByText('55')).toBeInTheDocument();
      expect(screen.getByText('20')).toBeInTheDocument();
    });

    expect(screen.getByText('Not enough data')).toBeInTheDocument();
    expect(screen.getByText('Feasibility data missing.')).toBeInTheDocument();
    expect(
      screen.getByText(
        'overall_score = sum(dimension_score * weight) / sum(weights) for active dimensions.',
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'Risk scoring evaluates project specifications and requirements clarity, not personal capabilities or performance.',
      ),
    ).toBeInTheDocument();

    // Click evidence quote to highlight in left pane
    fireEvent.click(screen.getByRole('button', { name: '“maybe”' }));
    const verbatim = screen.getByTestId('verbatim-source-text');
    const mark = verbatim.querySelector('mark');
    expect(mark).not.toBeNull();
    expect(mark?.textContent).toContain('maybe');
  });

  it('shows designed empty state before running risk check', async () => {
    renderWorkspace();

    fireEvent.click(screen.getByRole('tab', { name: /Risk/i }));
    expect(await screen.findByText('No risk assessment run yet')).toBeInTheDocument();
  });
});
