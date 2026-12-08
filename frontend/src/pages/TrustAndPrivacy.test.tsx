import { fireEvent, render, screen } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MotionShell } from '@/components/shared/MotionShell';
import { ToastHost } from '@/components/shared/Toast';
import i18n from '@/i18n';
import { ApiError, api } from '@/lib/api';
import { PrivacyPage } from '@/pages/PrivacyPage';
import { TrustPage } from '@/pages/TrustPage';
import { AnalysisProvider } from '@/store/analysisStore';
import { ThemeProvider } from '@/store/themeStore';

function renderWithProviders(ui: React.ReactNode) {
  return render(
    <ThemeProvider>
      <AnalysisProvider>
        <MotionShell>
          <ToastHost>
            <I18nextProvider i18n={i18n}>{ui}</I18nextProvider>
          </ToastHost>
        </MotionShell>
      </AnalysisProvider>
    </ThemeProvider>,
  );
}

describe('TrustPage & PrivacyPage', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.restoreAllMocks();
    void i18n.changeLanguage('en');
  });

  afterEach(() => {
    void i18n.changeLanguage('en');
  });

  it('shows no evaluation state on /trust when API returns no_evaluation_run_yet', async () => {
    vi.spyOn(api, 'trustReport').mockResolvedValueOnce({
      status: 'no_evaluation_run_yet',
      message: 'No evaluation report available yet.',
    });

    renderWithProviders(<TrustPage />);

    expect(
      await screen.findByText('No evaluation has been run yet'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('No evaluation report available yet.'),
    ).toBeInTheDocument();
  });

  it('renders /trust charts and metadata from API trust report', async () => {
    vi.spyOn(api, 'trustReport').mockResolvedValueOnce({
      date: '2026-12-08',
      model: 'claude-sonnet-4',
      verified_quote_rate: 96,
      dropped_items: 1,
      counts_per_state: {
        confirmed: 12,
        unclear: 4,
        missing: 2,
      },
      per_language: [
        { language: 'en', verified_quote_rate: 98 },
        { language: 'hi', verified_quote_rate: 95 },
        { language: 'te', verified_quote_rate: 94 },
      ],
    });

    renderWithProviders(<TrustPage />);

    expect(await screen.findByText('2026-12-08')).toBeInTheDocument();
    expect(screen.getByText('claude-sonnet-4')).toBeInTheDocument();
    expect(screen.getByText('96%')).toBeInTheDocument();
    expect(screen.getByText('1')).toBeInTheDocument();

    expect(screen.getByRole('list', { name: 'Counts per state' })).toHaveTextContent('12');
    expect(screen.getByRole('list', { name: 'Per-language results' })).toHaveTextContent('98%');
  });

  it('shows ErrorState with API error code on /trust when backend fails', async () => {
    vi.spyOn(api, 'trustReport').mockRejectedValueOnce(
      new ApiError({
        code: 'NETWORK_ERROR',
        status: 0,
        title: 'Network error',
        detail: 'Failed to reach API server',
      }),
    );

    renderWithProviders(<TrustPage />);

    expect(await screen.findByText(/Error code:\s*NETWORK_ERROR/i)).toBeInTheDocument();
  });

  it('renders /privacy in English, Hindi, and Telugu with storage, modes, masking limits, and clear data', async () => {
    renderWithProviders(<PrivacyPage />);

    expect(screen.getByText('What is stored where')).toBeInTheDocument();
    expect(screen.getByText('Masking limits')).toBeInTheDocument();
    expect(
      screen.getByText(/Nothing is persisted on the BriefReady server/i),
    ).toBeInTheDocument();

    // Switch to Hindi
    await i18n.changeLanguage('hi');
    expect(await screen.findByText('कहाँ क्या सहेजा जाता है')).toBeInTheDocument();
    expect(screen.getByText('मास्किंग की सीमाएँ')).toBeInTheDocument();

    // Switch to Telugu
    await i18n.changeLanguage('te');
    expect(await screen.findByText('ఎక్కడ ఏమి నిల్వ చేయబడుతుంది')).toBeInTheDocument();
    expect(screen.getByText('మాస్కింగ్ పరిమితులు')).toBeInTheDocument();

    // Clear all local data dialog
    fireEvent.click(screen.getByRole('button', { name: 'అన్ని స్థానిక డేటాను క్లియర్ చేయండి' }));
    expect(await screen.findByText('అన్ని స్థానిక డేటాను క్లియర్ చేయాలా?')).toBeInTheDocument();
  });
});
