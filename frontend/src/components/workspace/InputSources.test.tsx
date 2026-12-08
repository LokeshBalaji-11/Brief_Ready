import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MotionShell } from '@/components/shared/MotionShell';
import { ToastHost } from '@/components/shared/Toast';
import { TooltipProvider } from '@/components/ui/tooltip';
import i18n from '@/i18n';
import { api, ApiError } from '@/lib/api';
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

describe('InputSourcesPanel & HighlightedThread', () => {
  beforeEach(() => {
    window.localStorage.clear();
    Element.prototype.scrollIntoView = vi.fn();
    vi.restoreAllMocks();
  });

  it('validates 5 MB limit, unsupported types, scanned-PDF errors, and shows editable extraction preview', async () => {
    const ingestSpy = vi
      .spyOn(api, 'ingestFile')
      .mockRejectedValueOnce(
        new ApiError({
          code: 'HTTP_ERROR',
          status: 422,
          title: 'UNSUPPORTED_SCANNED_PDF',
          detail:
            'UNSUPPORTED_SCANNED_PDF: Scanned or image-only PDFs are not supported (no OCR available).',
        }),
      )
      .mockResolvedValueOnce({
        text: 'Extracted brief text from PDF.',
        pages: [{ page_number: 1, text: 'Extracted brief text from PDF.' }],
      });

    renderWorkspace();

    fireEvent.click(screen.getByRole('tab', { name: /Upload file/i }));

    const fileInput = screen.getByLabelText(/Choose file/i, { selector: 'input' });

    // 1. Over 5 MB client-side check
    const oversized = new File(['x'], 'big.pdf', { type: 'application/pdf' });
    Object.defineProperty(oversized, 'size', { value: 6 * 1024 * 1024 });
    fireEvent.change(fileInput, { target: { files: [oversized] } });
    expect(await screen.findByText(/File size exceeds the 5 MB limit\./i)).toBeTruthy();

    // 2. Unsupported file type client-side check
    const imageFile = new File(['img'], 'photo.png', { type: 'image/png' });
    fireEvent.change(fileInput, { target: { files: [imageFile] } });
    expect(await screen.findByText(/Unsupported file type\. Allowed: PDF, DOCX, TXT\./i)).toBeTruthy();

    // 3. Scanned-PDF API error
    const scannedPdf = new File(['%PDF-1.4'], 'scanned.pdf', { type: 'application/pdf' });
    fireEvent.change(fileInput, { target: { files: [scannedPdf] } });
    expect(
      await screen.findByText(/Please paste the text or upload a text-based PDF\/DOCX\/TXT/i),
    ).toBeTruthy();

    // 4. Successful extraction into editable preview
    const validPdf = new File(['%PDF-1.4 text'], 'brief.pdf', { type: 'application/pdf' });
    fireEvent.change(fileInput, { target: { files: [validPdf] } });

    const preview = (await screen.findByLabelText(
      /Extracted text preview/i,
    )) as HTMLTextAreaElement;
    expect(preview.value).toBe('Extracted brief text from PDF.');

    fireEvent.change(preview, { target: { value: 'Edited extracted brief text.' } });
    expect(preview.value).toBe('Edited extracted brief text.');
    expect(ingestSpy).toHaveBeenCalledTimes(2);
  });

  it('parses thread export to m1..mN, adds speaker message, passes thread[] to analyze, and highlights inside matching message', async () => {
    const parseSpy = vi.spyOn(api, 'threadParse').mockResolvedValueOnce({
      messages: [
        { id: 'm1', speaker: 'Client', text: 'We need a booking portal.' },
        { id: 'm2', speaker: 'Client', text: 'Launch must be by 15 May with Stripe.' },
      ],
    });

    // Backend concatenates `${speaker}: ${text}` joined by '\n'
    const m1Line = 'Client: We need a booking portal.';
    const m2Line = 'Client: Launch must be by 15 May with Stripe.';
    const combined = `${m1Line}\n${m2Line}`;
    const quoteText = 'by 15 May';
    const quoteStart = combined.indexOf(quoteText);
    const quoteEnd = quoteStart + quoteText.length;

    const analyzeSpy = vi.spyOn(api, 'analyze').mockResolvedValueOnce({
      items: [
        {
          id: 'timeline',
          title: 'Launch deadline',
          status: 'confirmed',
          source: 'ai',
          quote: {
            text: quoteText,
            cp_start: quoteStart,
            cp_end: quoteEnd,
            utf16_start: quoteStart,
            utf16_end: quoteEnd,
            message_id: 'm2',
          },
        },
      ],
      lexicon_items: [],
      contradictions: [],
      brief: { timeline: '15 May' },
      questions: [],
      dropped_quotes_count: 0,
      privacy: { mode: 'off', redactions: {}, ai_used: true },
    });

    renderWorkspace();

    fireEvent.click(screen.getByRole('tab', { name: /Thread/i }));

    fireEvent.change(screen.getByLabelText(/Paste WhatsApp or Slack export/i), {
      target: {
        value: 'Client: We need a booking portal.\nClient: Launch must be by 15 May with Stripe.',
      },
    });
    fireEvent.click(screen.getByRole('button', { name: /Parse thread/i }));

    await waitFor(() => {
      expect(parseSpy).toHaveBeenCalled();
      expect(screen.getByText('m1')).toBeTruthy();
      expect(screen.getByText('m2')).toBeTruthy();
    });

    // Add an extra message with speaker -> m3
    fireEvent.change(screen.getByLabelText('Speaker'), { target: { value: 'PM' } });
    fireEvent.change(screen.getByLabelText('Message text'), {
      target: { value: 'Confirmed, noted.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Add message/i }));

    expect(await screen.findByText('m3')).toBeTruthy();

    // Analyze passes thread[]
    fireEvent.click(screen.getByRole('button', { name: 'Analyze' }));

    await waitFor(() => {
      expect(analyzeSpy).toHaveBeenCalledWith({
        thread: [
          { id: 'm1', speaker: 'Client', text: 'We need a booking portal.' },
          { id: 'm2', speaker: 'Client', text: 'Launch must be by 15 May with Stripe.' },
          { id: 'm3', speaker: 'PM', text: 'Confirmed, noted.' },
        ],
        privacy_mode: 'off',
        output_language: 'match_input',
      });
    });

    // Click the item -> highlights the span inside m2
    fireEvent.click(await screen.findByText('Launch deadline'));

    const m2Card = screen.getByTestId('thread-message-m2');
    const markInM2 = within(m2Card).getByText('by 15 May');
    expect(markInM2.tagName.toLowerCase()).toBe('mark');
  });
});
