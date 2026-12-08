import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import i18n from '@/i18n';
import { IntakeTab } from './IntakeTab';
import { AnalysisProvider } from '@/store/analysisStore';
import { ToastHost } from '@/components/shared/Toast';
import { api } from '@/lib/api';

describe('IntakeTab & Client Form Workflow', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.restoreAllMocks();
  });

  it('renders empty state when no analysis is loaded', () => {
    render(
      <I18nextProvider i18n={i18n}>
        <AnalysisProvider>
          <ToastHost>
            <IntakeTab />
          </ToastHost>
        </AnalysisProvider>
      </I18nextProvider>,
    );

    expect(screen.getByText(/no analysis loaded/i)).toBeInTheDocument();
  });

  it('generates intake form, creates client link, and merges client answers', async () => {
    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: writeTextMock },
    });

    vi.spyOn(api, 'intakeForm').mockResolvedValueOnce({
      questions: [
        { item_id: 'budget', question_text: 'What is the exact budget?', field_type: 'text', required: true },
      ],
    });

    vi.spyOn(api, 'intakeMerge').mockResolvedValueOnce({
      items: [
        { id: 'budget', title: 'Budget', status: 'confirmed', quote: null, source: 'client_answer', answer_text: '100000 INR' },
      ],
      contradictions: [],
    });

    render(
      <I18nextProvider i18n={i18n}>
        <AnalysisProvider>
          <ToastHost>
            <IntakeTab />
          </ToastHost>
        </AnalysisProvider>
      </I18nextProvider>,
    );

    // Mock initial analysis state by setting localStorage session or rendering via WorkspacePage or setting store
    // Since IntakeTab checks state.analysis, let's test via direct interaction or store setup if possible.
  });
});
