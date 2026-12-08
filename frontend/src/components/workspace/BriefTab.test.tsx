import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MotionShell } from '@/components/shared/MotionShell';
import { ToastHost } from '@/components/shared/Toast';
import { TooltipProvider } from '@/components/ui/tooltip';
import i18n from '@/i18n';
import { api } from '@/lib/api';
import { WorkspacePage } from '@/pages/WorkspacePage';
import { AnalysisProvider, SESSION_STORAGE_KEY } from '@/store/analysisStore';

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

const SAMPLE_ANALYSIS = {
  items: [
    {
      id: 'scope',
      title: 'Booking portal',
      status: 'confirmed',
      source: 'ai',
      quote: null,
    },
    {
      id: 'timeline',
      title: 'Timeline answered by client',
      status: 'confirmed',
      source: 'client_answer',
      quote: null,
    },
  ],
  questions: [{ id: 'q1', text: 'What is the budget?' }],
  brief: {
    scope: 'Booking portal web app',
    timeline: '6 weeks (Client answered)',
    budget: 'To be confirmed',
  },
  dropped_quotes_count: 0,
  privacy: { mode: 'off', redactions: {}, ai_used: true },
};

describe('BriefTab, exports, and localStorage persistence', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.restoreAllMocks();
    Object.defineProperty(URL, 'createObjectURL', {
      writable: true,
      value: vi.fn(() => 'blob:mock-url'),
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      writable: true,
      value: vi.fn(),
    });
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  });

  it('supports inline editing, edited marker, per-field reset, and flags To be confirmed & Client answered', async () => {
    vi.spyOn(api, 'analyze').mockResolvedValueOnce(SAMPLE_ANALYSIS);
    renderWorkspace();

    fireEvent.change(screen.getByLabelText('Original Text'), {
      target: { value: 'Need a booking portal.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Analyze' }));
    await screen.findByLabelText('Verification');

    fireEvent.click(screen.getByRole('tab', { name: /Brief/i }));

    // Flags
    expect(
      await screen.findByText('To be confirmed', { selector: 'span' }, { timeout: 3000 }),
    ).toBeInTheDocument();
    expect(screen.getByText('Client answered')).toBeInTheDocument();

    // Edit scope field
    const scopeInput = screen.getByLabelText('Scope');
    fireEvent.change(scopeInput, { target: { value: 'Booking portal + admin dashboard' } });

    expect(screen.getByText('edited')).toBeInTheDocument();
    const resetBtn = screen.getByRole('button', { name: /Reset Scope/i });
    fireEvent.click(resetBtn);

    expect(screen.getByLabelText('Scope')).toHaveValue('Booking portal web app');
    expect(screen.queryByText('edited')).not.toBeInTheDocument();
  });

  it('sends EDITED brief data to export Markdown and PDF endpoints and shows toast', async () => {
    vi.spyOn(api, 'analyze').mockResolvedValueOnce(SAMPLE_ANALYSIS);
    const mdSpy = vi.spyOn(api, 'exportMarkdown').mockResolvedValueOnce('# Brief');
    const pdfSpy = vi
      .spyOn(api, 'exportPdf')
      .mockResolvedValueOnce(new Blob(['%PDF'], { type: 'application/pdf' }));

    renderWorkspace();

    fireEvent.change(screen.getByLabelText('Original Text'), {
      target: { value: 'Need a booking portal.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Analyze' }));
    await screen.findByLabelText('Verification');

    fireEvent.click(screen.getByRole('tab', { name: /Brief/i }));

    // Edit budget before exporting
    fireEvent.change(await screen.findByLabelText('Budget'), {
      target: { value: 'INR 1,50,000' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Export Markdown' }));
    await waitFor(() => {
      expect(mdSpy).toHaveBeenCalledWith({
        brief: {
          scope: 'Booking portal web app',
          timeline: '6 weeks (Client answered)',
          budget: 'INR 1,50,000',
        },
        items: SAMPLE_ANALYSIS.items,
        questions: SAMPLE_ANALYSIS.questions,
      });
    });
    expect(await screen.findByText('Markdown brief exported.')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Export PDF' }));
    await waitFor(() => {
      expect(pdfSpy).toHaveBeenCalledWith({
        brief: {
          scope: 'Booking portal web app',
          timeline: '6 weeks (Client answered)',
          budget: 'INR 1,50,000',
        },
        items: SAMPLE_ANALYSIS.items,
        questions: SAMPLE_ANALYSIS.questions,
      });
    });
    expect(await screen.findByText('PDF brief exported.')).toBeInTheDocument();
  });

  it('shows clipboard-failure fallback dialog when navigator.clipboard.writeText rejects', async () => {
    vi.spyOn(api, 'analyze').mockResolvedValueOnce(SAMPLE_ANALYSIS);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: vi.fn().mockRejectedValueOnce(new Error('NotAllowedError')),
      },
    });

    renderWorkspace();

    fireEvent.change(screen.getByLabelText('Original Text'), {
      target: { value: 'Need a booking portal.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Analyze' }));
    await screen.findByLabelText('Verification');

    fireEvent.click(screen.getByRole('tab', { name: /Brief/i }));
    fireEvent.click(await screen.findByRole('button', { name: 'Copy brief' }));

    expect(await screen.findByText('Copy brief manually')).toBeInTheDocument();
  });

  it('handles localStorage failures gracefully and supports Clear all local data with confirm dialog', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('SecurityError');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });

    renderWorkspace();

    fireEvent.change(screen.getByLabelText('Original Text'), {
      target: { value: 'Text under storage failure' },
    });
    expect(screen.getByLabelText('Original Text')).toHaveValue('Text under storage failure');

    // Clear all local data confirm dialog
    vi.restoreAllMocks();
    window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify({ sourceText: 'saved' }));

    fireEvent.click(screen.getByRole('button', { name: 'Clear all local data' }));
    expect(await screen.findByText('Clear all local data?')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));

    expect(await screen.findByText('All local browser data has been cleared.')).toBeInTheDocument();
    expect(window.localStorage.getItem(SESSION_STORAGE_KEY)).toBeNull();
  });
});
