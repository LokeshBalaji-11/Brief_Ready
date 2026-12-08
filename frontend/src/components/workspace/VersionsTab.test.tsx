import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MotionShell } from '@/components/shared/MotionShell';
import { ToastHost } from '@/components/shared/Toast';
import { TooltipProvider } from '@/components/ui/tooltip';
import i18n from '@/i18n';
import { api } from '@/lib/api';
import {
  createSnapshot,
  saveStoredSnapshots,
  SNAPSHOTS_STORAGE_KEY,
} from '@/lib/snapshots';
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

describe('VersionsTab', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.restoreAllMocks();
  });

  it('creates SHA-256 snapshot, re-analyzes updated Indic message, calls POST /api/diff, and renders + / - markers, item changes & drift flags', async () => {
    const initialText = 'हमें बुकिंग पोर्टल चाहिए';
    const updatedText = 'हमें मोबाइल पोर्टल और भुगतान चाहिए';

    vi.spyOn(api, 'analyze')
      .mockResolvedValueOnce({
        items: [{ id: 'scope', title: 'Booking portal', status: 'confirmed', quote: null }],
        brief: { scope: 'Booking portal' },
        questions: [],
        dropped_quotes_count: 0,
        privacy: { mode: 'off', redactions: {}, ai_used: true },
      })
      .mockResolvedValueOnce({
        items: [
          { id: 'scope', title: 'Mobile portal', status: 'confirmed', quote: null },
          { id: 'pay', title: 'Payment integration', category: 'feature', status: 'confirmed', quote: null },
        ],
        brief: { scope: 'Mobile portal + payments' },
        questions: [],
        dropped_quotes_count: 0,
        privacy: { mode: 'off', redactions: {}, ai_used: true },
      });

    const diffSpy = vi.spyOn(api, 'diff').mockResolvedValueOnce({
      brief_changes: [
        { field: 'scope', base_value: 'Booking portal', target_value: 'Mobile portal + payments' },
      ],
      added: [{ id: 'pay', title: 'Payment integration' }],
      removed: [],
      changed: [{ id: 'scope', base_label: 'Booking portal', target_label: 'Mobile portal' }],
      scope_drift_flags: [
        {
          warning: 'Scope drift detected: New features added without budget change.',
          added_features_count: 1,
        },
      ],
    });

    renderWorkspace();

    fireEvent.change(screen.getByLabelText('Original Text'), {
      target: { value: initialText },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Analyze' }));
    await screen.findByLabelText('Verification');

    fireEvent.click(screen.getByRole('tab', { name: /Versions/i }));

    // Create snapshot
    fireEvent.click(await screen.findByRole('button', { name: 'Create snapshot' }));
    expect(await screen.findByText('SHA-256 verified')).toBeInTheDocument();
    expect(window.localStorage.getItem(SNAPSHOTS_STORAGE_KEY)).not.toBeNull();

    // Paste updated message & Re-analyze & Compare
    fireEvent.change(screen.getByLabelText('Updated client message'), {
      target: { value: updatedText },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Re-analyze & Compare' }));

    await waitFor(() => {
      expect(diffSpy).toHaveBeenCalled();
    });

    // Drift flags
    expect(
      await screen.findByText('Scope drift detected: New features added without budget change.'),
    ).toBeInTheDocument();

    // Word diff with + and - markers
    const wordDiff = screen.getByTestId('word-diff-output');
    expect(wordDiff).toHaveTextContent('-बुकिंग');
    expect(wordDiff).toHaveTextContent('+मोबाइल');
    expect(wordDiff).toHaveTextContent('+भुगतान');

    // Item changes
    expect(screen.getByText('Payment integration')).toBeInTheDocument();
    expect(screen.getByText('Mobile portal')).toBeInTheDocument();
  });

  it('warns on SHA-256 mismatch when stored snapshot has been tampered with', async () => {
    const snap = await createSnapshot({
      originalText: 'Original text',
      items: [],
      brief: { scope: 'Original' },
    });
    saveStoredSnapshots([
      {
        id: snap.id,
        createdAt: snap.createdAt,
        sha256: snap.sha256,
        payload: { ...snap.payload, originalText: 'Tampered text' },
      },
    ]);

    renderWorkspace();
    fireEvent.click(screen.getByRole('tab', { name: /Versions/i }));

    expect(await screen.findByText('Checksum mismatch')).toBeInTheDocument();
    expect(
      screen.getByText(/Warning: one or more snapshots failed SHA-256 verification/i),
    ).toBeInTheDocument();
  });
});
