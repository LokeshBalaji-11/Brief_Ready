import { useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Info,
  Play,
  Quote,
} from 'lucide-react';
import * as m from 'motion/react-m';
import { useTranslation } from 'react-i18next';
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
  type FeasibilityResponse,
  type PrivacyMode,
} from '@/lib/api';
import type { QuoteSpan } from '@/lib/highlight';
import { cn } from '@/lib/utils';

interface FeasibilityAlert {
  rule_id: string;
  severity: 'error' | 'warning' | 'info';
  message: string;
  quote: QuoteSpan | null;
}

interface ParsedFeasibility {
  status: string;
  estimatedHoursLow?: string;
  estimatedHoursHigh?: string;
  estimatedCostLow?: string;
  estimatedCostHigh?: string;
  currency?: string;
  alerts: FeasibilityAlert[];
  disclaimer?: string;
  budgetQuote: QuoteSpan | null;
  deadlineQuote: QuoteSpan | null;
}

function parseQuoteSpan(raw: unknown): QuoteSpan | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (
    typeof r.utf16_start === 'number' &&
    typeof r.utf16_end === 'number' &&
    Number.isFinite(r.utf16_start) &&
    Number.isFinite(r.utf16_end)
  ) {
    return {
      text: typeof r.text === 'string' ? r.text : '',
      utf16_start: r.utf16_start,
      utf16_end: r.utf16_end,
    };
  }
  return null;
}

function parseFeasibilityResponse(raw: FeasibilityResponse | null): ParsedFeasibility | null {
  if (!raw || typeof raw !== 'object') return null;
  const root = raw as Record<string, unknown>;
  const feas =
    root.feasibility && typeof root.feasibility === 'object'
      ? (root.feasibility as Record<string, unknown>)
      : root;

  const status = typeof feas.status === 'string' ? feas.status : 'unknown';
  const disclaimer =
    typeof feas.disclaimer === 'string'
      ? feas.disclaimer
      : typeof root.disclaimer === 'string'
        ? root.disclaimer
        : undefined;

  const budgetSignal =
    root.budget_signal && typeof root.budget_signal === 'object'
      ? (root.budget_signal as Record<string, unknown>)
      : null;
  const deadlineSignal =
    root.deadline_signal && typeof root.deadline_signal === 'object'
      ? (root.deadline_signal as Record<string, unknown>)
      : null;

  const budgetQuote = parseQuoteSpan(budgetSignal?.quote);
  const deadlineQuote = parseQuoteSpan(deadlineSignal?.quote);

  const rawAlerts = Array.isArray(feas.alerts) ? feas.alerts : [];
  const alerts: FeasibilityAlert[] = [];
  for (let i = 0; i < rawAlerts.length; i += 1) {
    const entry = rawAlerts[i];
    if (!entry || typeof entry !== 'object') continue;
    const a = entry as Record<string, unknown>;
    const sev =
      a.severity === 'error' || a.severity === 'warning' || a.severity === 'info'
        ? a.severity
        : 'warning';
    alerts.push({
      rule_id: typeof a.rule_id === 'string' ? a.rule_id : `alert-${i}`,
      severity: sev,
      message: typeof a.message === 'string' ? a.message : '',
      quote: parseQuoteSpan(a.quote),
    });
  }

  return {
    status,
    estimatedHoursLow:
      feas.estimated_hours_low != null ? String(feas.estimated_hours_low) : undefined,
    estimatedHoursHigh:
      feas.estimated_hours_high != null ? String(feas.estimated_hours_high) : undefined,
    estimatedCostLow:
      feas.estimated_cost_low != null ? String(feas.estimated_cost_low) : undefined,
    estimatedCostHigh:
      feas.estimated_cost_high != null ? String(feas.estimated_cost_high) : undefined,
    currency: typeof feas.currency === 'string' ? feas.currency : undefined,
    alerts,
    disclaimer,
    budgetQuote,
    deadlineQuote,
  };
}

function SeverityBadge({ severity }: { severity: 'error' | 'warning' | 'info' }) {
  const { t } = useTranslation();

  if (severity === 'error') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-state-missing-border bg-state-missing-bg px-2.5 py-0.5 text-caption font-medium text-state-missing-fg">
        <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{t('workspace.feasibility.severity.error')}</span>
      </span>
    );
  }

  if (severity === 'warning') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-state-unclear-border bg-state-unclear-bg px-2.5 py-0.5 text-caption font-medium text-state-unclear-fg">
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{t('workspace.feasibility.severity.warning')}</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-border bg-subtle px-2.5 py-0.5 text-caption font-medium text-ink-secondary">
      <Info className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{t('workspace.feasibility.severity.info')}</span>
    </span>
  );
}

interface FeasibilityTabProps {
  sourceText: string;
  privacyMode: PrivacyMode;
  result: FeasibilityResponse | null;
  onResult: (result: FeasibilityResponse | null) => void;
  onHighlightQuote: (key: string, quote: QuoteSpan) => void;
}

export function FeasibilityTab({
  sourceText,
  privacyMode,
  result,
  onResult,
  onHighlightQuote,
}: FeasibilityTabProps) {
  const { t } = useTranslation();
  const [hourlyRate, setHourlyRate] = useState<string>('1000');
  const [weeklyHours, setWeeklyHours] = useState<string>('40');
  const [currency, setCurrency] = useState<string>('INR');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);

  const parsed = parseFeasibilityResponse(result);

  const handleRun = async () => {
    if (!sourceText.trim() || loading) return;
    setLoading(true);
    setError(null);
    try {
      const rateNum = Number(hourlyRate);
      const hoursNum = Number(weeklyHours);
      const res = await api.feasibility({
        text: sourceText,
        privacy_mode: privacyMode,
        hourly_rate: Number.isFinite(rateNum) && rateNum > 0 ? rateNum : 1000,
        weekly_hours: Number.isFinite(hoursNum) && hoursNum > 0 ? hoursNum : 40,
        currency: currency || 'INR',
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
      <SectionCard
        title={t('workspace.feasibility.title')}
        subtitle={t('workspace.feasibility.subtitle')}
        actions={
          <Button
            type="button"
            size="sm"
            disabled={!sourceText.trim() || loading}
            onClick={() => void handleRun()}
          >
            <Play className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {loading
                ? t('workspace.feasibility.running')
                : t('workspace.feasibility.run')}
            </span>
          </Button>
        }
      >
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label
              htmlFor="feas-hourly-rate"
              className="mb-1 block text-caption font-medium text-ink-secondary"
            >
              {t('workspace.feasibility.hourlyRateLabel')}
            </label>
            <input
              id="feas-hourly-rate"
              type="number"
              min={1}
              value={hourlyRate}
              onChange={(e) => setHourlyRate(e.target.value)}
              className="h-9 w-full rounded-md border border-border bg-canvas px-3 font-mono text-body-sm text-ink-primary focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>

          <div>
            <label
              htmlFor="feas-weekly-hours"
              className="mb-1 block text-caption font-medium text-ink-secondary"
            >
              {t('workspace.feasibility.weeklyHoursLabel')}
            </label>
            <input
              id="feas-weekly-hours"
              type="number"
              min={1}
              value={weeklyHours}
              onChange={(e) => setWeeklyHours(e.target.value)}
              className="h-9 w-full rounded-md border border-border bg-canvas px-3 font-mono text-body-sm text-ink-primary focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>

          <div>
            <label
              htmlFor="feas-currency"
              className="mb-1 block text-caption font-medium text-ink-secondary"
            >
              {t('workspace.feasibility.currencyLabel')}
            </label>
            <Select value={currency} onValueChange={setCurrency}>
              <SelectTrigger id="feas-currency" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="INR">INR</SelectItem>
                <SelectItem value="USD">USD</SelectItem>
                <SelectItem value="EUR">EUR</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </SectionCard>

      {loading ? (
        <SkeletonBlock lines={4} />
      ) : error ? (
        <ErrorState error={error} onRetry={() => void handleRun()} />
      ) : !parsed ? (
        <EmptyState
          title={t('workspace.feasibility.emptyTitle')}
          description={t('workspace.feasibility.emptyBody')}
        />
      ) : (
        <div className="space-y-4">
          {parsed.status === 'insufficient_data' ? (
            <section
              aria-label={t('workspace.feasibility.insufficientTitle')}
              className="rounded-lg border border-state-unclear-border bg-state-unclear-bg/50 p-4 text-state-unclear-fg"
            >
              <div className="flex items-center gap-2 font-semibold">
                <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <h3 className="text-body-sm">
                  {t('workspace.feasibility.insufficientTitle')}
                </h3>
              </div>
              <p className="mt-1 text-caption opacity-90">
                {t('workspace.feasibility.insufficientBody')}
              </p>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-body-sm">
                {parsed.alerts.map((a) => (
                  <li key={a.rule_id}>{a.message}</li>
                ))}
              </ul>
            </section>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {parsed.estimatedHoursLow && parsed.estimatedHoursHigh ? (
                <div className="rounded-md border border-border bg-surface p-3.5">
                  <p className="text-caption text-ink-muted">
                    {t('workspace.feasibility.hoursRangeLabel')}
                  </p>
                  <p className="mt-1 font-mono text-h3 text-ink-primary">
                    {parsed.estimatedHoursLow} – {parsed.estimatedHoursHigh}
                  </p>
                </div>
              ) : null}

              {parsed.estimatedCostLow && parsed.estimatedCostHigh ? (
                <div className="rounded-md border border-border bg-surface p-3.5">
                  <p className="text-caption text-ink-muted">
                    {t('workspace.feasibility.costRangeLabel')}
                  </p>
                  <p className="mt-1 font-mono text-h3 text-ink-primary">
                    {parsed.estimatedCostLow} – {parsed.estimatedCostHigh}{' '}
                    {parsed.currency ?? ''}
                  </p>
                </div>
              ) : null}
            </div>
          )}

          {/* Evidence quotes from API signals */}
          {parsed.budgetQuote || parsed.deadlineQuote ? (
            <div className="flex flex-wrap gap-2">
              {parsed.budgetQuote ? (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    onHighlightQuote('feas-budget', parsed.budgetQuote!)
                  }
                >
                  <Quote className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {t('workspace.feasibility.budgetEvidence')}: “
                    {parsed.budgetQuote.text}”
                  </span>
                </Button>
              ) : null}
              {parsed.deadlineQuote ? (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    onHighlightQuote('feas-deadline', parsed.deadlineQuote!)
                  }
                >
                  <Quote className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {t('workspace.feasibility.deadlineEvidence')}: “
                    {parsed.deadlineQuote.text}”
                  </span>
                </Button>
              ) : null}
            </div>
          ) : null}

          {/* Alert cards */}
          {parsed.alerts.length > 0 ? (
            <div className="space-y-2.5">
              {parsed.alerts.map((alert, idx) => {
                const shouldAnimate = idx < 8;
                const linkedQuote =
                  alert.quote ??
                  (alert.rule_id.includes('budget')
                    ? parsed.budgetQuote
                    : alert.rule_id.includes('timeline') ||
                        alert.rule_id.includes('deadline')
                      ? parsed.deadlineQuote
                      : null);

                return (
                  <m.div
                    key={`${alert.rule_id}-${idx}`}
                    initial={shouldAnimate ? { opacity: 0, y: 6 } : false}
                    animate={{ opacity: 1, y: 0 }}
                    transition={
                      shouldAnimate
                        ? {
                            duration: 0.24,
                            delay: idx * 0.04,
                            ease: [0.16, 1, 0.3, 1],
                          }
                        : undefined
                    }
                    className={cn(
                      'rounded-md border border-border bg-surface p-4 shadow-soft',
                    )}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <SeverityBadge severity={alert.severity} />
                      <span className="font-mono text-caption text-ink-muted">
                        {alert.rule_id}
                      </span>
                    </div>

                    <p className="mt-2 font-sans text-body-sm text-ink-primary">
                      {alert.message}
                    </p>

                    {linkedQuote ? (
                      <button
                        type="button"
                        onClick={() =>
                          onHighlightQuote(
                            `feas-alert-${alert.rule_id}-${idx}`,
                            linkedQuote,
                          )
                        }
                        className="mt-2 inline-flex items-center gap-1.5 rounded-sm border border-border bg-subtle px-2 py-1 text-caption font-medium text-accent transition-colors hover:bg-accent-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <Quote className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span>
                          {t('workspace.feasibility.evidenceLabel')}: “
                          {linkedQuote.text}”
                        </span>
                      </button>
                    ) : null}
                  </m.div>
                );
              })}
            </div>
          ) : (
            <p className="text-body-sm text-ink-secondary">
              {t('workspace.feasibility.noAlerts')}
            </p>
          )}

          {/* Heuristic disclaimer from API */}
          {parsed.disclaimer ? (
            <div
              role="note"
              className="flex items-start gap-2 rounded-md border border-border bg-subtle/70 px-3.5 py-2.5 text-caption text-ink-secondary"
            >
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-muted" aria-hidden="true" />
              <div>
                <span className="font-semibold text-ink-primary">
                  {t('workspace.feasibility.disclaimerLabel')}:{' '}
                </span>
                <span>{parsed.disclaimer}</span>
              </div>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
