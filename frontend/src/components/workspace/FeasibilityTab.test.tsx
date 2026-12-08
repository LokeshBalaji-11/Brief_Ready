import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MotionShell } from '@/components/shared/MotionShell';
import { ToastHost } from '@/components/shared/Toast';
import { TooltipProvider } from '@/components/ui/tooltip';
import i18n from '@/i18n';
import { ApiError, api } from '@/lib/api';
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

describe('FeasibilityTab', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.restoreAllMocks();
  });

  it('shows labelled defaults, sends edited rate/hours/currency to POST /api/feasibility, renders alerts + disclaimer, and highlights evidence quote', async () => {
    const sourceText = 'Need booking portal with budget ₹20,000 in 2 weeks.';
    const budgetQuote = '₹20,000';
    const budgetStart = sourceText.indexOf(budgetQuote);

    Element.prototype.scrollIntoView = vi.fn();

    vi.spyOn(api, 'analyze').mockResolvedValueOnce({
      items: [],
      brief: {},
      questions: [],
      dropped_quotes_count: 0,
      privacy: { mode: 'off', redactions: {}, ai_used: true },
    });

    const feasSpy = vi.spyOn(api, 'feasibility').mockResolvedValueOnce({
      feasibility: {
        status: 'at_risk',
        estimated_hours_low: '40',
        estimated_hours_high: '60',
        estimated_cost_low: '48000',
        estimated_cost_high: '72000',
        currency: 'INR',
        disclaimer: 'Heuristic estimate only; not a binding quote.',
        alerts: [
          {
            rule_id: 'budget_insufficient',
            severity: 'error',
            message: 'Budget (20000 INR) is lower than estimated minimum cost (48000 INR).',
          },
        ],
      },
      budget_signal: {
        value: '20000',
        quote: {
          text: budgetQuote,
          utf16_start: budgetStart,
          utf16_end: budgetStart + budgetQuote.length,
        },
      },
      deadline_signal: {
        value: '2',
        quote: null,
      },
      privacy: { mode: 'off', redactions: {}, ai_used: true },
    });

    renderWorkspace();

    fireEvent.change(screen.getByLabelText('Original Text'), {
      target: { value: sourceText },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Analyze' }));
    await screen.findByLabelText('Verification');

    fireEvent.click(screen.getByRole('tab', { name: /Feasibility/i }));

    // Labelled defaults
    const rateInput = await screen.findByLabelText('Hourly rate (default: 1000)');
    const hoursInput = screen.getByLabelText('Weekly hours (default: 40)');
    expect(screen.getByLabelText('Currency (default: INR)')).toBeInTheDocument();
    expect(rateInput).toHaveValue(1000);
    expect(hoursInput).toHaveValue(40);

    // Edit rate and hours
    fireEvent.change(rateInput, { target: { value: '1200' } });
    fireEvent.change(hoursInput, { target: { value: '30' } });
    fireEvent.click(screen.getByRole('button', { name: 'Run' }));

    await waitFor(() => {
      expect(feasSpy).toHaveBeenCalledWith({
        text: sourceText,
        privacy_mode: 'off',
        hourly_rate: 1200,
        weekly_hours: 30,
        currency: 'INR',
      });
    });

    // Alert card with severity (icon + text), API arithmetic text, and disclaimer
    expect(await screen.findByText('Critical')).toBeInTheDocument();
    expect(
      screen.getByText('Budget (20000 INR) is lower than estimated minimum cost (48000 INR).'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Heuristic estimate only; not a binding quote.'),
    ).toBeInTheDocument();

    // Click evidence quote to highlight in left pane
    fireEvent.click(
      screen.getByRole('button', { name: /Highlight evidence: “₹20,000”/i }),
    );
    const verbatim = screen.getByTestId('verbatim-source-text');
    const mark = verbatim.querySelector('mark');
    expect(mark?.textContent).toBe('₹20,000');
  });

  it('renders insufficient data panel when API returns status insufficient_data', async () => {
    vi.spyOn(api, 'feasibility').mockResolvedValueOnce({
      feasibility: {
        status: 'insufficient_data',
        alerts: [
          {
            rule_id: 'missing_budget',
            severity: 'error',
            message: 'Budget is missing or not specified.',
          },
          {
            rule_id: 'missing_deadline',
            severity: 'error',
            message: 'Deadline is missing or not specified.',
          },
        ],
        disclaimer: 'Provide budget and deadline for heuristic checks.',
      },
    });

    renderWorkspace();

    fireEvent.change(screen.getByLabelText('Original Text'), {
      target: { value: 'Need a website.' },
    });
    fireEvent.click(screen.getByRole('tab', { name: /Feasibility/i }));
    fireEvent.click(await screen.findByRole('button', { name: 'Run' }));

    const panel = await screen.findByRole('region', { name: 'Insufficient data' });
    expect(panel).toHaveTextContent('Budget is missing or not specified.');
    expect(panel).toHaveTextContent('Deadline is missing or not specified.');
    expect(
      screen.getByText('Provide budget and deadline for heuristic checks.'),
    ).toBeInTheDocument();
  });

  it('shows ErrorState with API error code when POST /api/feasibility fails', async () => {
    vi.spyOn(api, 'feasibility').mockRejectedValueOnce(
      new ApiError({
        code: 'LLM_UNAVAILABLE',
        status: 503,
        title: 'Service Unavailable',
        detail: 'Anthropic API key is not configured',
      }),
    );

    renderWorkspace();

    fireEvent.change(screen.getByLabelText('Original Text'), {
      target: { value: 'Need a website.' },
    });
    fireEvent.click(screen.getByRole('tab', { name: /Feasibility/i }));
    fireEvent.click(await screen.findByRole('button', { name: 'Run' }));

    expect(await screen.findByText(/Error code:\s*LLM_UNAVAILABLE/i)).toBeInTheDocument();
  });
});
