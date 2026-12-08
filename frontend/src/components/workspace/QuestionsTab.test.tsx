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

describe('QuestionsTab', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.restoreAllMocks();
  });

  it('sorts by priority, shows priority badges and draft banner, links to items, supports Hindi/Telugu editing and Copy/Copy all', async () => {
    const sourceText = 'Need portal. बजट क्या है? చెల్లింపు గేట్‌వే ఏది?';
    const budgetTarget = 'बजट क्या है?';
    const budgetStart = sourceText.indexOf(budgetTarget);

    Element.prototype.scrollIntoView = vi.fn();
    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: writeTextMock },
    });

    vi.spyOn(api, 'analyze').mockResolvedValueOnce({
      items: [
        {
          id: 'budget',
          title: 'Budget in Hindi',
          status: 'unclear',
          source: 'ai',
          quote: {
            text: budgetTarget,
            utf16_start: budgetStart,
            utf16_end: budgetStart + budgetTarget.length,
          },
        },
        {
          id: 'payment',
          title: 'Payment gateway in Telugu',
          status: 'missing',
          source: 'ai',
          quote: null,
        },
        {
          id: 'timeline',
          title: 'Target launch',
          status: 'unclear',
          source: 'ai',
          quote: null,
        },
      ],
      questions: [
        { item_id: 'timeline', question: 'When do you want to launch?', priority: 3 },
        { item_id: 'budget', question: 'आपका अनुमानित बजट क्या है?', priority: 1 },
        { item_id: 'payment', question: 'మీరు ఏ చెల్లింపు గేట్‌వేని ఉపయోగిస్తారు?', priority: 2 },
      ],
      brief: { scope: 'Portal' },
      dropped_quotes_count: 0,
      privacy: { mode: 'off', redactions: {}, ai_used: true },
    });

    renderWorkspace();

    fireEvent.change(screen.getByLabelText('Original Text'), {
      target: { value: sourceText },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Analyze' }));

    expect(await screen.findByTestId('tab-count-questions')).toHaveTextContent('3');
    fireEvent.click(screen.getByRole('tab', { name: /Questions/i }));

    // Draft-only banner
    expect(await screen.findByText('Draft only. Nothing is sent.')).toBeInTheDocument();

    // Priority badges (icon + text) and sorted order: P1 (Hindi), P2 (Telugu), P3 (English)
    expect(screen.getByText('P1 · High')).toBeInTheDocument();
    expect(screen.getByText('P2 · Medium')).toBeInTheDocument();
    expect(screen.getByText('P3 · Standard')).toBeInTheDocument();

    const textareas = [
      screen.getByLabelText('Question 1'),
      screen.getByLabelText('Question 2'),
      screen.getByLabelText('Question 3'),
    ];
    expect(textareas[0]).toHaveValue('आपका अनुमानित बजट क्या है?');
    expect(textareas[1]).toHaveValue('మీరు ఏ చెల్లింపు గేట్‌వేని ఉపయోగిస్తారు?');
    expect(textareas[2]).toHaveValue('When do you want to launch?');

    // Clicking linked item highlights its quote in left pane
    fireEvent.click(screen.getByRole('button', { name: 'Budget in Hindi' }));
    const verbatim = screen.getByTestId('verbatim-source-text');
    const mark = verbatim.querySelector('mark');
    expect(mark?.textContent).toBe(budgetTarget);

    // Edit question 1 (Hindi) and test per-question Copy + Copy all
    fireEvent.change(textareas[0], {
      target: { value: 'क्या आपका बजट ₹50,000 है?' },
    });

    const tabpanel = screen.getByRole('tabpanel');
    const copyButtons = within(tabpanel).getAllByRole('button', { name: 'Copy' });
    fireEvent.click(copyButtons[0]);
    await waitFor(() => {
      expect(writeTextMock).toHaveBeenCalledWith('क्या आपका बजट ₹50,000 है?');
    });

    fireEvent.click(screen.getByRole('button', { name: 'Copy all' }));
    await waitFor(() => {
      expect(writeTextMock).toHaveBeenCalledWith(
        '1. क्या आपका बजट ₹50,000 है?\n2. మీరు ఏ చెల్లింపు గేట్‌వేని ఉపయోగిస్తారు?\n3. When do you want to launch?',
      );
    });
  });

  it('shows designed empty state when no questions exist', async () => {
    renderWorkspace();

    fireEvent.click(screen.getByRole('tab', { name: /Questions/i }));
    expect(await screen.findByText('No questions generated')).toBeInTheDocument();
  });
});
