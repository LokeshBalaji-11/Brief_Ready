import { useState, type ReactNode } from 'react';
import { AlertTriangle, Info, MessageSquareReply } from 'lucide-react';
import * as m from 'motion/react-m';
import { useTranslation } from 'react-i18next';
import { CopyButton } from '@/components/shared/CopyButton';
import { EmptyState } from '@/components/shared/EmptyState';
import { ErrorState } from '@/components/shared/ErrorState';
import { SectionCard } from '@/components/shared/SectionCard';
import { SkeletonBlock } from '@/components/shared/SkeletonBlock';
import { Button } from '@/components/ui/button';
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
  type AnalyzeResponse,
  type NegotiateResponse,
  type PrivacyMode,
} from '@/lib/api';
import type { ExtractedItem } from '@/lib/highlight';

const PLACEHOLDER_REGEX = /(\[[A-Z0-9 _-]+\])/g;

function renderWithPlaceholders(text: string): ReactNode[] {
  const parts = text.split(PLACEHOLDER_REGEX);
  return parts.map((part, idx) => {
    if (part.startsWith('[') && part.endsWith(']') && /^\[[A-Z0-9 _-]+\]$/.test(part)) {
      return (
        <mark
          key={idx}
          data-testid="negotiation-placeholder"
          className="rounded-sm border border-state-unclear-border bg-state-unclear-bg px-1 py-0.5 font-medium text-state-unclear-fg"
        >
          {part}
        </mark>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

interface ParsedNegotiate {
  variants: string[];
  warnings: string[];
}

function parseNegotiateResponse(raw: NegotiateResponse | null): ParsedNegotiate | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const variants: string[] = [];
  if (typeof r.variant_1 === 'string' && r.variant_1.trim()) variants.push(r.variant_1);
  if (typeof r.variant_2 === 'string' && r.variant_2.trim()) variants.push(r.variant_2);
  if (Array.isArray(r.variants)) {
    for (const v of r.variants) {
      if (typeof v === 'string' && v.trim()) variants.push(v);
    }
  }

  const warnings: string[] = Array.isArray(r.warnings)
    ? r.warnings.filter((w): w is string => typeof w === 'string' && w.trim().length > 0)
    : [];

  if (variants.length === 0 && warnings.length === 0) return null;
  return { variants, warnings };
}

interface NegotiationTabProps {
  analysis: AnalyzeResponse | null;
  items: ExtractedItem[];
  editedBrief: Record<string, string>;
  privacyMode: PrivacyMode;
  result: NegotiateResponse | null;
  onResult: (result: NegotiateResponse | null) => void;
}

export function NegotiationTab({
  analysis,
  items,
  editedBrief,
  privacyMode,
  result,
  onResult,
}: NegotiationTabProps) {
  const { t } = useTranslation();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [targetMessage, setTargetMessage] = useState('');
  const [tone, setTone] = useState<'friendly' | 'firm' | 'professional'>('friendly');
  const [outputLanguage, setOutputLanguage] = useState<'en' | 'hi' | 'te'>('en');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);

  const parsed = parseNegotiateResponse(result);
  const canSubmit = (targetMessage.trim().length > 0 || selectedIds.length > 0) && !loading;

  const toggleItem = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleGenerate = async () => {
    if (!canSubmit) return;
    setLoading(true);
    setError(null);

    const rawItems =
      analysis && typeof analysis === 'object' && Array.isArray((analysis as Record<string, unknown>).items)
        ? ((analysis as Record<string, unknown>).items as Record<string, unknown>[])
        : [];

    const pickedRawItems = rawItems.filter(
      (raw) => typeof raw.id === 'string' && selectedIds.includes(raw.id),
    );
    const pickedTitles = items
      .filter((it) => selectedIds.includes(it.id))
      .map((it) => it.title)
      .filter(Boolean)
      .join('; ');

    const target = targetMessage.trim() || pickedTitles;

    try {
      const res = await api.negotiate({
        brief: editedBrief,
        items: pickedRawItems,
        target,
        tone,
        output_language: outputLanguage,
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
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      <div
        role="status"
        className="flex items-center gap-2 rounded-md border border-border bg-subtle px-3.5 py-2.5 text-body-sm font-medium text-ink-primary"
      >
        <Info className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
        <span>{t('workspace.questions.draftBanner')}</span>
      </div>

      <SectionCard
        title={t('workspace.negotiation.title')}
        subtitle={t('workspace.negotiation.subtitle')}
        actions={
          <Button
            type="button"
            size="sm"
            disabled={!canSubmit}
            onClick={() => void handleGenerate()}
          >
            <MessageSquareReply className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {loading
                ? t('workspace.negotiation.generating')
                : t('workspace.negotiation.generate')}
            </span>
          </Button>
        }
      >
        <div className="space-y-4">
          {items.length > 0 ? (
            <div className="space-y-2">
              <p className="text-caption font-medium text-ink-secondary">
                {t('workspace.negotiation.pickItemsLabel')}
              </p>
              <div className="flex flex-wrap gap-2">
                {items.map((item) => {
                  const checked = selectedIds.includes(item.id);
                  return (
                    <label
                      key={item.id}
                      className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-border bg-canvas px-2.5 py-1.5 text-caption text-ink-primary hover:bg-subtle"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleItem(item.id)}
                        className="h-3.5 w-3.5 rounded border-border-strong accent-accent"
                      />
                      <span>{item.title || item.id}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          ) : null}

          <div>
            <label
              htmlFor="negotiation-target-message"
              className="mb-1 block text-caption font-medium text-ink-secondary"
            >
              {t('workspace.negotiation.messageLabel')}
            </label>
            <textarea
              id="negotiation-target-message"
              rows={3}
              value={targetMessage}
              onChange={(e) => setTargetMessage(e.target.value)}
              placeholder={t('workspace.negotiation.messagePlaceholder')}
              className="w-full resize-y rounded-md border border-border bg-canvas p-3 font-sans text-body-sm text-ink-primary placeholder:text-ink-muted focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="negotiation-tone"
                className="mb-1 block text-caption font-medium text-ink-secondary"
              >
                {t('workspace.negotiation.toneLabel')}
              </label>
              <Select
                value={tone}
                onValueChange={(v) => setTone(v as 'friendly' | 'firm' | 'professional')}
              >
                <SelectTrigger id="negotiation-tone" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="friendly">{t('workspace.negotiation.tones.friendly')}</SelectItem>
                  <SelectItem value="firm">{t('workspace.negotiation.tones.firm')}</SelectItem>
                  <SelectItem value="professional">
                    {t('workspace.negotiation.tones.professional')}
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <label
                htmlFor="negotiation-output-language"
                className="mb-1 block text-caption font-medium text-ink-secondary"
              >
                {t('workspace.negotiation.outputLanguageLabel')}
              </label>
              <Select
                value={outputLanguage}
                onValueChange={(v) => setOutputLanguage(v as 'en' | 'hi' | 'te')}
              >
                <SelectTrigger id="negotiation-output-language" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="en">{t('language.en')}</SelectItem>
                  <SelectItem value="hi">{t('language.hi')}</SelectItem>
                  <SelectItem value="te">{t('language.te')}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>
      </SectionCard>

      {loading ? (
        <SkeletonBlock lines={4} />
      ) : error ? (
        <ErrorState error={error} onRetry={() => void handleGenerate()} />
      ) : !parsed ? (
        <EmptyState
          title={t('workspace.negotiation.emptyTitle')}
          description={t('workspace.negotiation.emptyBody')}
        />
      ) : (
        <div className="space-y-4">
          {parsed.warnings.length > 0 ? (
            <div
              role="alert"
              className="rounded-md border border-state-unclear-border bg-state-unclear-bg/50 p-3.5 text-state-unclear-fg"
            >
              <div className="flex items-center gap-2 font-semibold">
                <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="text-body-sm">{t('workspace.negotiation.warningsTitle')}</span>
              </div>
              <ul className="mt-1.5 list-disc space-y-1 pl-5 text-caption">
                {parsed.warnings.map((w, idx) => (
                  <li key={idx}>{w}</li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="grid gap-4 md:grid-cols-2">
            {parsed.variants.map((variant, idx) => (
              <m.div
                key={idx}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.24,
                  delay: idx * 0.05,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="flex flex-col justify-between rounded-lg border border-border bg-surface p-4 shadow-soft"
              >
                <div>
                  <div className="mb-3 flex items-center justify-between gap-2 border-b border-border pb-2">
                    <h3 className="text-body-sm font-semibold text-ink-primary">
                      {t('workspace.negotiation.variantTitle', { index: idx + 1 })}
                    </h3>
                    <CopyButton value={variant} />
                  </div>
                  <p className="whitespace-pre-wrap font-sans text-body-sm leading-relaxed text-ink-primary">
                    {renderWithPlaceholders(variant)}
                  </p>
                </div>
              </m.div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
