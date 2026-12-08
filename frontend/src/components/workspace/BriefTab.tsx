import { useState } from 'react';
import {
  Check,
  Copy,
  FileDown,
  FileText,
  Pencil,
  RotateCcw,
  UserCheck,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { EmptyState } from '@/components/shared/EmptyState';
import { ErrorState } from '@/components/shared/ErrorState';
import { SectionCard } from '@/components/shared/SectionCard';
import { StateBadge } from '@/components/shared/StateBadge';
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
import { api, ApiError, type AnalyzeResponse } from '@/lib/api';
import { cn } from '@/lib/utils';

const TO_BE_CONFIRMED_LITERALS = new Set([
  'to be confirmed',
  'पुष्टि की जानी बाकी है',
  'నిర్ధారించవలసి ఉంది',
]);

const KNOWN_FIELD_KEYS = new Set([
  'scope',
  'timeline',
  'budget',
  'ownership',
  'tech_stack',
  'deliverables',
]);

function isToBeConfirmedValue(value: string): boolean {
  return TO_BE_CONFIRMED_LITERALS.has(value.trim().toLowerCase());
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

interface BriefTabProps {
  analysis: AnalyzeResponse | null;
  originalBrief: Record<string, string>;
  editedBrief: Record<string, string>;
  onUpdateField: (key: string, value: string) => void;
  onResetField: (key: string) => void;
}

export function BriefTab({
  analysis,
  originalBrief,
  editedBrief,
  onUpdateField,
  onResetField,
}: BriefTabProps) {
  const { t } = useTranslation();
  const { showToast } = useToast();
  const [copied, setCopied] = useState(false);
  const [fallbackOpen, setFallbackOpen] = useState(false);
  const [fallbackText, setFallbackText] = useState('');
  const [exporting, setExporting] = useState<'markdown' | 'pdf' | null>(null);
  const [exportError, setExportError] = useState<ApiError | null>(null);

  const keys = Array.from(
    new Set([...Object.keys(originalBrief), ...Object.keys(editedBrief)]),
  );

  if (!analysis || keys.length === 0) {
    return (
      <EmptyState
        title={t('workspace.brief.emptyTitle')}
        description={t('workspace.brief.emptyBody')}
      />
    );
  }

  const rawRecord = analysis as Record<string, unknown>;
  const items = Array.isArray(rawRecord.items)
    ? (rawRecord.items as Record<string, unknown>[])
    : [];
  const questions = Array.isArray(rawRecord.questions)
    ? (rawRecord.questions as Record<string, unknown>[])
    : [];

  const getFieldLabel = (key: string) =>
    KNOWN_FIELD_KEYS.has(key) ? t(`workspace.brief.fields.${key}`) : key;

  const currentBriefPayload: Record<string, string> = {};
  for (const key of keys) {
    currentBriefPayload[key] = editedBrief[key] ?? originalBrief[key] ?? '';
  }

  const formattedPlainText = keys
    .map((key) => `${getFieldLabel(key)}: ${currentBriefPayload[key]}`)
    .join('\n\n');

  const handleCopyBrief = async () => {
    try {
      if (!navigator.clipboard || typeof navigator.clipboard.writeText !== 'function') {
        throw new Error('Clipboard API unavailable');
      }
      await navigator.clipboard.writeText(formattedPlainText);
      setCopied(true);
      showToast({ title: t('common.copySuccess') });
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setFallbackText(formattedPlainText);
      setFallbackOpen(true);
    }
  };

  const handleExportMarkdown = async () => {
    setExporting('markdown');
    setExportError(null);
    try {
      const md = await api.exportMarkdown({
        brief: currentBriefPayload,
        items,
        questions,
      });
      downloadBlob(new Blob([md], { type: 'text/markdown;charset=utf-8' }), 'brief.md');
      showToast({ title: t('workspace.brief.exportMarkdownSuccess') });
    } catch (err) {
      setExportError(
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
      setExporting(null);
    }
  };

  const handleExportPdf = async () => {
    setExporting('pdf');
    setExportError(null);
    try {
      const blob = await api.exportPdf({
        brief: currentBriefPayload,
        items,
        questions,
      });
      downloadBlob(blob, 'brief.pdf');
      showToast({ title: t('workspace.brief.exportPdfSuccess') });
    } catch (err) {
      setExportError(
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
      setExporting(null);
    }
  };

  return (
    <div className="space-y-4">
      <SectionCard
        title={t('workspace.brief.title')}
        subtitle={t('workspace.brief.subtitle')}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="secondary" size="sm" onClick={() => void handleCopyBrief()}>
              {copied ? (
                <Check className="h-3.5 w-3.5 text-state-confirmed-fg" aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{copied ? t('common.copied') : t('workspace.brief.copyBrief')}</span>
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={exporting !== null}
              onClick={() => void handleExportMarkdown()}
            >
              <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t('workspace.brief.exportMarkdown')}</span>
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={exporting !== null}
              onClick={() => void handleExportPdf()}
            >
              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t('workspace.brief.exportPdf')}</span>
            </Button>
          </div>
        }
      >
        {exportError ? (
          <ErrorState error={exportError} className="mb-4" />
        ) : null}

        <div className="space-y-4">
          {keys.map((key) => {
            const originalValue = originalBrief[key] ?? '';
            const value = currentBriefPayload[key];
            const isEdited = value !== originalValue;
            const isTbc = isToBeConfirmedValue(value);
            const isClientAnswered =
              originalValue.includes('(Client answered)') ||
              value.includes('(Client answered)') ||
              items.some((item) => item.id === key && item.source === 'client_answer');
            const inputId = `brief-field-${key}`;

            return (
              <div
                key={key}
                className={cn(
                  'rounded-md border p-3.5 transition-colors',
                  isTbc
                    ? 'border-state-unclear-border bg-state-unclear-bg/25'
                    : 'border-border bg-canvas/60',
                )}
              >
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <label
                      htmlFor={inputId}
                      className="text-body-sm font-semibold text-ink-primary"
                    >
                      {getFieldLabel(key)}
                    </label>

                    {isTbc ? (
                      <StateBadge
                        state="unclear"
                        label={t('workspace.brief.toBeConfirmed')}
                      />
                    ) : null}

                    {isClientAnswered ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-state-confirmed-border bg-state-confirmed-bg px-2 py-0.5 text-caption font-medium text-state-confirmed-fg">
                        <UserCheck className="h-3 w-3" aria-hidden="true" />
                        <span>{t('workspace.brief.clientAnswered')}</span>
                      </span>
                    ) : null}

                    {isEdited ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-accent/30 bg-accent-soft px-2 py-0.5 text-caption font-medium text-accent">
                        <Pencil className="h-3 w-3" aria-hidden="true" />
                        <span>{t('workspace.brief.editedBadge')}</span>
                      </span>
                    ) : null}
                  </div>

                  {isEdited ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => onResetField(key)}
                      aria-label={`${t('workspace.brief.resetField')} ${getFieldLabel(key)}`}
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{t('workspace.brief.resetField')}</span>
                    </Button>
                  ) : null}
                </div>

                <textarea
                  id={inputId}
                  rows={2}
                  value={value}
                  onChange={(e) => onUpdateField(key, e.target.value)}
                  className="w-full resize-y rounded-sm border border-border bg-surface px-3 py-2 font-sans text-body-sm text-ink-primary focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </div>
            );
          })}
        </div>
      </SectionCard>

      <Dialog open={fallbackOpen} onOpenChange={setFallbackOpen}>
        <DialogContent closeLabel={t('common.close')}>
          <DialogHeader>
            <DialogTitle>{t('workspace.brief.copyFallbackTitle')}</DialogTitle>
            <DialogDescription>{t('workspace.brief.copyFallbackBody')}</DialogDescription>
          </DialogHeader>
          <textarea
            readOnly
            rows={8}
            value={fallbackText}
            onFocus={(e) => e.currentTarget.select()}
            className="w-full rounded-md border border-border bg-canvas p-3 font-sans text-body-sm text-ink-primary focus:outline-none focus:ring-2 focus:ring-ring"
          />
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => setFallbackOpen(false)}>
              {t('common.close')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
