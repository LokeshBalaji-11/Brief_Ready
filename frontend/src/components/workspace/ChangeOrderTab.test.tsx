import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MotionShell } from '@/components/shared/MotionShell';
import { ToastHost } from '@/components/shared/Toast';
import { TooltipProvider } from '@/components/ui/tooltip';
import i18n from '@/i18n';
import { api } from '@/lib/api';
import { WorkspacePage } from '@/pages/WorkspacePage';
import { AnalysisProvider, CHANGE_ORDER_STORAGE_KEY } from '@/store/analysisStore';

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

describe('ChangeOrderTab', () => {
  beforeEach(() => {
    window.localStorage.clear();
    Element.prototype.scrollIntoView = vi.fn();
    vi.restoreAllMocks();
  });

  it('receives Out items, edits inputs, displays server-only sentinel totals, freezes, and exports/copies without send', async () => {
    const sourceText = 'Build booking portal with Stripe payments.';
    const items = [
      {
        id: 'scope-1',
        title: 'Booking portal',
        category: 'scope',
        status: 'confirmed',
        quote: null,
      },
    ];

    vi.spyOn(api, 'analyze').mockResolvedValueOnce({
      items,
      lexicon_items: [],
      contradictions: [],
      brief: { scope: 'Booking portal' },
      questions: [],
      dropped_quotes_count: 0,
      privacy: { mode: 'off', redactions: {}, ai_used: true },
    });

    vi.spyOn(api, 'lockBaseline').mockResolvedValueOnce({
      hash: 'sha256:base123',
      canonical_data: items,
    });

    const newMessage = 'Please also add a mobile iOS app.';
    const iosStart = newMessage.indexOf('mobile iOS app');

    vi.spyOn(api, 'scopeClassify').mockResolvedValueOnce({
      requests: [
        {
          item: 'Native iOS app',
          classification: 'out',
          new_quote: {
            text: 'mobile iOS app',
            cp_start: iosStart,
            cp_end: iosStart + 'mobile iOS app'.length,
            utf16_start: iosStart,
            utf16_end: iosStart + 'mobile iOS app'.length,
          },
          baseline_quote: null,
        },
      ],
      dropped_quotes_count: 0,
      drift_score: 100,
      formula_text: 'drift_score = 100',
      disclaimer: 'Heuristic scope comparison.',
      privacy: { mode: 'off', redactions: {}, ai_used: true },
    });

    // Return sentinel math values distinct from 6 * 1500 = 9000 to prove the UI never computes totals
    const changeOrderSpy = vi.spyOn(api, 'changeOrder').mockResolvedValueOnce({
      itemized: [
        {
          description: 'Native iOS app',
          hours: '6',
          rate: '1500',
          amount: '7777.77',
        },
      ],
      subtotal: '8888.88',
      tax: '111.11',
      total: '9999.99',
      currency: 'USD',
      content_hash: 'sha256-change-order-hash-001',
      email_draft: {
        subject: 'Change Order: Native iOS app',
        body: 'Please review the attached change order totaling 9999.99 USD.',
      },
      markdown_export: '# Change Order\n\nTotal: 9999.99 USD',
      pdf_export: window.btoa('%PDF-1.4 mock-bytes'),
      privacy: { mode: 'off', redactions: {}, ai_used: true },
    });

    const createObjectUrlSpy = vi.fn().mockReturnValue('blob:mock-change-order');
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      value: createObjectUrlSpy,
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      value: vi.fn(),
    });
    const anchorClickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {});

    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: writeTextMock },
    });

    renderWorkspace();

    // 1. Analyze brief
    fireEvent.change(screen.getByLabelText('Original Text'), {
      target: { value: sourceText },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Analyze' }));
    await screen.findByLabelText('Verification');

    // 2. Scope tab -> Lock baseline -> Classify -> Send Out item to Change Order
    fireEvent.click(screen.getByRole('tab', { name: /Scope/i }));
    fireEvent.click(await screen.findByRole('button', { name: /Lock baseline/i }));
    await waitFor(() => {
      expect(screen.getByText('sha256:base123')).toBeTruthy();
    });

    fireEvent.change(screen.getByLabelText(/New client message/i), {
      target: { value: newMessage },
    });
    fireEvent.click(screen.getByRole('button', { name: /Classify scope/i }));

    const sendToCoBtn = await screen.findByRole('button', { name: /Send to change order/i });
    fireEvent.click(sendToCoBtn);

    // 3. Switch to Change Order tab
    fireEvent.click(screen.getByRole('tab', { name: /Change Order/i }));

    // Edit hours, rate, currency, tax_percent, deadline_impact
    const hoursInput = await screen.findByLabelText('Hours Native iOS app');
    fireEvent.change(hoursInput, { target: { value: '6' } });

    fireEvent.change(screen.getByLabelText('Hourly rate'), { target: { value: '1500' } });

    fireEvent.click(screen.getByLabelText('Currency'));
    fireEvent.click(await screen.findByRole('option', { name: 'USD' }));

    fireEvent.change(screen.getByLabelText('Tax % (optional)'), { target: { value: '18' } });
    fireEvent.change(screen.getByLabelText('Deadline impact (optional)'), {
      target: { value: '+5 business days' },
    });

    fireEvent.click(screen.getByRole('button', { name: /Calculate change order/i }));

    await waitFor(() => {
      expect(changeOrderSpy).toHaveBeenCalledWith({
        items: [{ description: 'Native iOS app', hours: 6 }],
        hourly_rate: 1500,
        currency: 'USD',
        tax_percent: 18,
        deadline_impact: '+5 business days',
        output_language: 'en',
        privacy_mode: 'off',
      });
    });

    // Verify sentinel API totals (never computed in UI: 6*1500=9000 must NOT appear)
    expect(await screen.findByText('7777.77 USD')).toBeTruthy();
    expect(screen.getByText('8888.88 USD')).toBeTruthy();
    expect(screen.getByText('111.11 USD')).toBeTruthy();
    expect(screen.getByText('9999.99 USD')).toBeTruthy();
    expect(screen.getByText('sha256-change-order-hash-001')).toBeTruthy();
    expect(screen.queryByText(/9000/)).toBeNull();

    // Verify no Send button anywhere
    expect(screen.queryByRole('button', { name: /^Send$/i })).toBeNull();

    // Download Markdown and PDF
    fireEvent.click(screen.getByRole('button', { name: /Download Markdown/i }));
    fireEvent.click(screen.getByRole('button', { name: /Download PDF/i }));
    expect(createObjectUrlSpy).toHaveBeenCalledTimes(2);
    expect(anchorClickSpy).toHaveBeenCalledTimes(2);

    // Copy email draft
    fireEvent.click(screen.getByRole('button', { name: /Copy email draft/i }));
    await waitFor(() => {
      expect(writeTextMock).toHaveBeenCalledWith(
        'Change Order: Native iOS app\n\nPlease review the attached change order totaling 9999.99 USD.',
      );
    });

    // Approve & freeze -> Frozen marker and locked controls
    fireEvent.click(screen.getByRole('button', { name: /Approve & freeze/i }));
    expect(await screen.findByText(/^Frozen$/)).toBeTruthy();
    expect((screen.getByLabelText('Hourly rate') as HTMLInputElement).disabled).toBe(true);
    expect(
      (screen.getByRole('button', { name: /Calculate change order/i }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
    expect(window.localStorage.getItem(CHANGE_ORDER_STORAGE_KEY)).toContain('"frozen":true');
  });
});
