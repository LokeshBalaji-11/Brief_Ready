import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MotionShell } from '@/components/shared/MotionShell';
import { ToastHost } from '@/components/shared/Toast';
import { PrivacySummary } from '@/components/workspace/PrivacySummary';
import i18n from '@/i18n';
import { ApiError, api } from '@/lib/api';
import { WorkspacePage } from '@/pages/WorkspacePage';
import { AnalysisProvider, PRIVACY_MODE_STORAGE_KEY } from '@/store/analysisStore';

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

describe('Privacy mode control & workspace integration', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.restoreAllMocks();
  });

  it('persists privacy_mode selection in localStorage and shows best-effort masking explanation', () => {
    renderWorkspace();

    const redactRadio = screen.getByRole('radio', {
      name: /Mask personal details before AI/i,
    });
    fireEvent.click(redactRadio);

    expect(window.localStorage.getItem(PRIVACY_MODE_STORAGE_KEY)).toBe('redact');
    expect(screen.getByText(/Best-effort masking/i)).toBeInTheDocument();
  });

  it('restores privacy_mode from localStorage and disables AI-dependent tabs in no_ai mode', () => {
    window.localStorage.setItem(PRIVACY_MODE_STORAGE_KEY, 'no_ai');
    renderWorkspace();

    const noAiRadio = screen.getByRole('radio', {
      name: /No-AI mode/i,
    });
    expect(noAiRadio).toHaveAttribute('aria-checked', 'true');

    // Deterministic tabs remain enabled
    expect(screen.getByRole('tab', { name: 'Items' })).toBeEnabled();
    expect(screen.getByRole('tab', { name: 'Brief' })).toBeEnabled();
    expect(screen.getByRole('tab', { name: 'Risk' })).toBeEnabled();
    expect(screen.getByRole('tab', { name: 'Versions' })).toBeEnabled();

    // AI-dependent tabs are disabled
    for (const tabName of [
      'Questions',
      'Feasibility',
      'Negotiation',
      'Scope',
      'Change Order',
      'Intake',
    ]) {
      expect(screen.getByRole('tab', { name: tabName })).toBeDisabled();
    }
  });

  it('sends privacy_mode to POST /api/analyze and displays the privacy response object', async () => {
    const analyzeSpy = vi.spyOn(api, 'analyze').mockResolvedValueOnce({
      items: [],
      privacy: {
        mode: 'redact',
        redactions: { email: 2, phone: 1 },
        ai_used: true,
      },
    });

    renderWorkspace();

    fireEvent.click(
      screen.getByRole('radio', { name: /Mask personal details before AI/i }),
    );
    fireEvent.change(screen.getByLabelText('Original Text'), {
      target: { value: 'Contact me at alice@example.com or 9876543210' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Analyze' }));

    await waitFor(() => {
      expect(analyzeSpy).toHaveBeenCalledWith({
        text: 'Contact me at alice@example.com or 9876543210',
        privacy_mode: 'redact',
        output_language: 'match_input',
      });
    });

    expect(await screen.findByText('AI used: yes')).toBeInTheDocument();
    expect(screen.getByText('email: 2')).toBeInTheDocument();
    expect(screen.getByText('phone: 1')).toBeInTheDocument();
  });

  it('shows dedicated explanation for 409 PRIVACY_MODE_NO_AI instead of generic error', async () => {
    vi.spyOn(api, 'analyze').mockRejectedValueOnce(
      new ApiError({
        code: 'PRIVACY_MODE_NO_AI',
        status: 409,
        title: 'Conflict',
        detail: 'PRIVACY_MODE_NO_AI',
      }),
    );

    renderWorkspace();

    fireEvent.click(screen.getByRole('radio', { name: /No-AI mode/i }));
    fireEvent.change(screen.getByLabelText('Original Text'), {
      target: { value: 'Need a website' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Analyze' }));

    expect(await screen.findByText('Blocked by No-AI mode')).toBeInTheDocument();
    expect(screen.getByText(/Error code:\s*PRIVACY_MODE_NO_AI/i)).toBeInTheDocument();
    expect(
      screen.getByText(/Switch the privacy mode above to Off or Mask personal details before AI/i),
    ).toBeInTheDocument();
  });

  it('renders PrivacySummary with AI used: no and None when redactions are empty', () => {
    render(
      <I18nextProvider i18n={i18n}>
        <PrivacySummary privacy={{ mode: 'no_ai', redactions: {}, ai_used: false }} />
      </I18nextProvider>,
    );

    expect(screen.getByText('AI used: no')).toBeInTheDocument();
    expect(screen.getByText('None')).toBeInTheDocument();
  });
});
