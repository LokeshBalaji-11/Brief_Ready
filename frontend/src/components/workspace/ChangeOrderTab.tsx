import { useState } from 'react';
import {
  Calculator,
  Check,
  Copy,
  FileDown,
  FileText,
  Lock,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { EmptyState } from '@/components/shared/EmptyState';
import { ErrorState } from '@/components/shared/ErrorState';
import { SectionCard } from '@/components/shared/SectionCard';
import { SkeletonBlock } from '@/components/shared/SkeletonBlock';
import { useToast } from '@/components/shared/Toast';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  api,
  ApiError,
  type ChangeOrderRequest,
  type ChangeOrderResponse,
  type PrivacyMode,
} from '@/lib/api';
import type { ChangeOrderDraftItem } from '@/store/analysisStore';

const CURRENCIES = ['INR', 'USD', 'EUR', 'GBP'] as const;

interface ParsedLineItem {
  description: string;
  hours: string;
  rate: string;
  amount: string;
}

interface ParsedChangeOrder {
  itemized: ParsedLineItem[];
  subtotal: string;
  tax: string;
  total: string;
  currency: string;
  contentHash: string;
  emailSubject: string;
  emailBody: string;
  markdownExport: string;
  pdfExport: string;
}

function asStr(v: unknown): string {
  if (typeof v === 'string') return v;
  if (typeof v === 'number') return String(v);
  return '';
}

function parseChangeOrderResponse(res: ChangeOrderResponse | null): ParsedChangeOrder | null {
  if (!res || typeof res !== 'object') return null;
  const r = res as Record<string, unknown>;
  const rawItems = Array.isArray(r.itemized) ? r.itemized : [];
  const itemized: ParsedLineItem[] = rawItems
    .filter((entry): entry is Record<string, unknown> => Boolean(entry && typeof entry === 'object'))
    .map((entry) => ({
      description: asStr(entry.description),
      hours: asStr(entry.hours),
      rate: asStr(entry.rate),
      amount: asStr(entry.amount),
    }));

  const emailRaw =
    r.email_draft && typeof r.email_draft === 'object'
      ? (r.email_draft as Record<string, unknown>)
      : {};

  return {
    itemized,
    subtotal: asStr(r.subtotal),
    tax: asStr(r.tax),
    total: asStr(r.total),
    currency: asStr(r.currency),
    contentHash: asStr(r.content_hash),
    emailSubject: asStr(emailRaw.subject),
    emailBody: asStr(emailRaw.body),
    markdownExport: asStr(r.markdown_export),
    pdfExport: asStr(r.pdf_export),
  };
}

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function decodeBase64ToBytes(base64: string): Uint8Array<ArrayBuffer> {
  const binary = window.atob(base64);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function toOutputLanguage(lang: string): ChangeOrderRequest['output_language'] {
  if (lang === 'hi' || lang === 'te') return lang;
  return 'en';
}

interface ChangeOrderTabProps {
  items: ChangeOrderDraftItem[];
  privacyMode: PrivacyMode;
  result: ChangeOrderResponse | null;
  frozen: boolean;
  onUpdateItem: (id: string, patch: Partial<Omit<ChangeOrderDraftItem, 'id'>>) => void;
  onRemoveItem: (id: string) => void;
  onResult: (result: ChangeOrderResponse | null) => void;
  onFreeze: () => void;
}

export function ChangeOrderTab({
  items,
  privacyMode,
  result,
  frozen,
  onUpdateItem,
  onRemoveItem,
  onResult,
  onFreeze,
}: ChangeOrderTabProps) {
  const { t, i18n } = useTranslation();
  const { showToast } = useToast();

  const [hourlyRate, setHourlyRate] = useState('1000');
  const [currency, setCurrency] = useState<string>('INR');
  const [taxPercent, setTaxPercent] = useState('');
  const [deadlineImpact, setDeadlineImpact] = useState('');
  const [calculating, setCalculating] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [clipboardFallbackText, setClipboardFallbackText] = useState<string | null>(null);

  const parsed = parseChangeOrderResponse(result);

  if (items.length === 0 && !parsed) {
    return (
      <EmptyState
        title={t('workspace.changeOrder.emptyTitle')}
        description={t('workspace.changeOrder.emptyBody')}
      />
    );
  }

  const handleCalculate = async () => {
    if (frozen || items.length === 0 || calculating) return;
    setCalculating(true);
    setError(null);
    try {
      const parsedTax = taxPercent.trim() === '' ? null : Number(taxPercent);
      const res = await api.changeOrder({
        items: items.map((item) => ({
          description: item.description,
          hours: Number(item.hours) || 0,
        })),
        hourly_rate: Number(hourlyRate) || 0,
        currency,
        tax_percent: parsedTax !== null && Number.isFinite(parsedTax) ? parsedTax : null,
        deadline_impact: deadlineImpact.trim() === '' ? null : deadlineImpact.trim(),
        output_language: toOutputLanguage(i18n.language),
        privacy_mode: privacyMode,
      });
      onResult(res);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err
          : new ApiError({
              code: 'UNKNOWN_ERROR',
              status: 0,
              title: t('errors.defaultTitle'),
              detail: t('errors.unknownError'),
            }),
      );
    } finally {
      setCalculating(false);
    }
  };

  const handleDownloadMarkdown = () => {
    if (!parsed?.markdownExport) return;
    const blob = new Blob([parsed.markdownExport], { type: 'text/markdown;charset=utf-8' });
    downloadBlob(blob, 'change-order.md');
    showToast({ title: t('workspace.changeOrder.markdownDownloaded') });
  };

  const handleDownloadPdf = () => {
    if (!parsed?.pdfExport) return;
    const bytes = decodeBase64ToBytes(parsed.pdfExport);
    const blob = new Blob([bytes], { type: 'application/pdf' });
    downloadBlob(blob, 'change-order.pdf');
    showToast({ title: t('workspace.changeOrder.pdfDownloaded') });
  };

  const handleCopyEmail = async () => {
    if (!parsed) return;
    const text = `${parsed.emailSubject}\n\n${parsed.emailBody}`.trim();
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedEmail(true);
      showToast({ title: t('workspace.changeOrder.emailCopied') });
      window.setTimeout(() => setCopiedEmail(false), 1800);
    } catch {
      setClipboardFallbackText(text);
    }
  };

  return (
    <div className="space-y-4">
      <SectionCard
        title={t('workspace.changeOrder.title')}
        subtitle={t('workspace.changeOrder.subtitle')}
        actions={
          frozen ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-status-confirmed/30 bg-status-confirmed/10 px-2.5 py-1 text-caption font-medium text-status-confirmed">
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t('workspace.changeOrder.frozenBadge')}</span>
            </span>
          ) : parsed ? (
            <Button type="button" size="sm" variant="secondary" onClick={onFreeze}>
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t('workspace.changeOrder.approveFreeze')}</span>
            </Button>
          ) : null
        }
      >
        {frozen ? (
          <div className="mb-4 flex items-center gap-2 rounded-md border border-status-confirmed/30 bg-status-confirmed/10 px-3 py-2 text-body-sm text-ink-primary">
            <Lock className="h-4 w-4 shrink-0 text-status-confirmed" aria-hidden="true" />
            <span>{t('workspace.changeOrder.frozenNotice')}</span>
          </div>
        ) : null}

        {items.length > 0 ? (
          <div className="space-y-4">
            <div className="space-y-2">
              <h3 className="text-caption font-semibold uppercase tracking-wider text-ink-muted">
                {t('workspace.changeOrder.itemsTitle')}
              </h3>
              <ul className="space-y-2">
                {items.map((item) => (
                  <li
                    key={item.id}
                    className="grid gap-2 rounded-md border border-border bg-subtle/40 p-2.5 sm:grid-cols-12 sm:items-center"
                  >
                    <div className="sm:col-span-7">
                      <label htmlFor={`co-desc-${item.id}`} className="sr-only">
                        {t('workspace.changeOrder.descriptionLabel')}
                      </label>
                      <input
                        id={`co-desc-${item.id}`}
                        type="text"
                        value={item.description}
                        disabled={frozen}
                        aria-label={`${t('workspace.changeOrder.descriptionLabel')} ${item.description}`}
                        onChange={(e) => onUpdateItem(item.id, { description: e.target.value })}
                        className="w-full rounded-sm border border-border bg-canvas px-2.5 py-1.5 text-body-sm text-ink-primary disabled:opacity-60"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label htmlFor={`co-hours-${item.id}`} className="sr-only">
                        {t('workspace.changeOrder.hoursLabel')}
                      </label>
                      <input
                        id={`co-hours-${item.id}`}
                        type="number"
                        min="0"
                        step="0.5"
                        value={item.hours}
                        disabled={frozen}
                        aria-label={`${t('workspace.changeOrder.hoursLabel')} ${item.description}`}
                        onChange={(e) =>
                          onUpdateItem(item.id, { hours: Number(e.target.value) || 0 })
                        }
                        className="w-full rounded-sm border border-border bg-canvas px-2.5 py-1.5 font-mono text-body-sm text-ink-primary disabled:opacity-60"
                      />
                    </div>
                    <div className="flex justify-end sm:col-span-2">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={frozen}
                        aria-label={`${t('workspace.changeOrder.removeItem')} ${item.description}`}
                        onClick={() => onRemoveItem(item.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="space-y-1">
                <label
                  htmlFor="co-rate"
                  className="block text-caption font-medium text-ink-secondary"
                >
                  {t('workspace.changeOrder.rateLabel')}
                </label>
                <input
                  id="co-rate"
                  type="number"
                  min="0"
                  step="50"
                  value={hourlyRate}
                  disabled={frozen}
                  onChange={(e) => setHourlyRate(e.target.value)}
                  className="w-full rounded-md border border-border bg-canvas px-2.5 py-1.5 font-mono text-body-sm text-ink-primary disabled:opacity-60"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="co-currency"
                  className="block text-caption font-medium text-ink-secondary"
                >
                  {t('workspace.changeOrder.currencyLabel')}
                </label>
                <Select value={currency} onValueChange={setCurrency} disabled={frozen}>
                  <SelectTrigger id="co-currency" aria-label={t('workspace.changeOrder.currencyLabel')}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CURRENCIES.map((code) => (
                      <SelectItem key={code} value={code}>
                        {code}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="co-tax"
                  className="block text-caption font-medium text-ink-secondary"
                >
                  {t('workspace.changeOrder.taxPercentLabel')}
                </label>
                <input
                  id="co-tax"
                  type="number"
                  min="0"
                  step="0.5"
                  value={taxPercent}
                  disabled={frozen}
                  placeholder="0"
                  onChange={(e) => setTaxPercent(e.target.value)}
                  className="w-full rounded-md border border-border bg-canvas px-2.5 py-1.5 font-mono text-body-sm text-ink-primary disabled:opacity-60"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="co-deadline"
                  className="block text-caption font-medium text-ink-secondary"
                >
                  {t('workspace.changeOrder.deadlineImpactLabel')}
                </label>
                <input
                  id="co-deadline"
                  type="text"
                  value={deadlineImpact}
                  disabled={frozen}
                  placeholder={t('workspace.changeOrder.deadlineImpactPlaceholder')}
                  onChange={(e) => setDeadlineImpact(e.target.value)}
                  className="w-full rounded-md border border-border bg-canvas px-2.5 py-1.5 text-body-sm text-ink-primary disabled:opacity-60"
                />
              </div>
            </div>

            <div>
              <Button
                type="button"
                size="sm"
                disabled={frozen || items.length === 0 || calculating}
                onClick={() => void handleCalculate()}
              >
                <Calculator className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {calculating
                    ? t('workspace.changeOrder.calculating')
                    : t('workspace.changeOrder.calculate')}
                </span>
              </Button>
            </div>
          </div>
        ) : null}
      </SectionCard>

      {error ? <ErrorState error={error} /> : null}

      {calculating ? (
        <SkeletonBlock lines={4} />
      ) : parsed ? (
        <div className="space-y-4">
          {/* Line items & Totals from POST /api/change-order */}
          <SectionCard
            title={t('workspace.changeOrder.lineItemsTitle')}
            actions={
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={!parsed.markdownExport}
                  onClick={handleDownloadMarkdown}
                >
                  <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t('workspace.changeOrder.downloadMarkdown')}</span>
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={!parsed.pdfExport}
                  onClick={handleDownloadPdf}
                >
                  <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t('workspace.changeOrder.downloadPdf')}</span>
                </Button>
              </div>
            }
          >
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-body-sm">
                <thead>
                  <tr className="border-b border-border text-caption uppercase tracking-wider text-ink-muted">
                    <th className="py-2 pr-3 font-medium">
                      {t('workspace.changeOrder.descriptionLabel')}
                    </th>
                    <th className="py-2 px-3 text-right font-medium">
                      {t('workspace.changeOrder.hoursLabel')}
                    </th>
                    <th className="py-2 px-3 text-right font-medium">
                      {t('workspace.changeOrder.rateColumn')}
                    </th>
                    <th className="py-2 pl-3 text-right font-medium">
                      {t('workspace.changeOrder.amountColumn')}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {parsed.itemized.map((row, idx) => (
                    <tr key={`${row.description}-${idx}`}>
                      <td className="py-2.5 pr-3 text-ink-primary">{row.description}</td>
                      <td className="py-2.5 px-3 text-right font-mono text-ink-secondary">
                        {row.hours}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-ink-secondary">
                        {row.rate} {parsed.currency}
                      </td>
                      <td className="py-2.5 pl-3 text-right font-mono text-ink-primary">
                        {row.amount} {parsed.currency}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <dl className="mt-4 space-y-1.5 border-t border-border pt-3 text-body-sm">
              <div className="flex items-center justify-between">
                <dt className="text-ink-secondary">{t('workspace.changeOrder.subtotalLabel')}</dt>
                <dd className="font-mono text-ink-primary">
                  {parsed.subtotal} {parsed.currency}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-ink-secondary">{t('workspace.changeOrder.taxLabel')}</dt>
                <dd className="font-mono text-ink-primary">
                  {parsed.tax} {parsed.currency}
                </dd>
              </div>
              <div className="flex items-center justify-between border-t border-border pt-2 font-semibold">
                <dt className="text-ink-primary">{t('workspace.changeOrder.totalLabel')}</dt>
                <dd className="font-mono text-h3 text-ink-primary">
                  {parsed.total} {parsed.currency}
                </dd>
              </div>
            </dl>

            {parsed.contentHash ? (
              <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border pt-3 text-caption text-ink-muted">
                <span>{t('workspace.changeOrder.contentHashLabel')}:</span>
                <code className="rounded-sm bg-subtle px-1.5 py-0.5 font-mono text-ink-primary">
                  {parsed.contentHash}
                </code>
              </div>
            ) : null}
          </SectionCard>

          {/* Email draft (text-only, no send) */}
          <SectionCard
            title={t('workspace.changeOrder.emailDraftTitle')}
            actions={
              <Button type="button" variant="secondary" size="sm" onClick={() => void handleCopyEmail()}>
                {copiedEmail ? (
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>
                  {copiedEmail ? t('common.copied') : t('workspace.changeOrder.copyEmail')}
                </span>
              </Button>
            }
          >
            <div className="space-y-3 text-body-sm">
              <div>
                <p className="text-caption font-medium text-ink-muted">
                  {t('workspace.changeOrder.emailSubjectLabel')}
                </p>
                <p className="mt-0.5 font-medium text-ink-primary">{parsed.emailSubject}</p>
              </div>
              <div>
                <p className="text-caption font-medium text-ink-muted">
                  {t('workspace.changeOrder.emailBodyLabel')}
                </p>
                <p className="mt-1 whitespace-pre-wrap rounded-md border border-border bg-subtle/40 p-3 text-ink-primary">
                  {parsed.emailBody}
                </p>
              </div>
            </div>
          </SectionCard>
        </div>
      ) : null}

      <Dialog
        open={Boolean(clipboardFallbackText)}
        onOpenChange={(open) => {
          if (!open) setClipboardFallbackText(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('common.copy')}</DialogTitle>
            <DialogDescription>{t('workspace.changeOrder.emailDraftTitle')}</DialogDescription>
          </DialogHeader>
          <textarea
            readOnly
            rows={8}
            value={clipboardFallbackText ?? ''}
            className="w-full rounded-md border border-border bg-canvas p-2.5 text-body-sm text-ink-primary"
          />
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => setClipboardFallbackText(null)}>
              {t('common.close')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
