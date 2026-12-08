import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  Info,
  Play,
  Quote,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { EmptyState } from '@/components/shared/EmptyState';
import { ErrorState } from '@/components/shared/ErrorState';
import { SectionCard } from '@/components/shared/SectionCard';
import { SkeletonBlock } from '@/components/shared/SkeletonBlock';
import { Button } from '@/components/ui/button';
import {
  api,
  ApiError,
  type AnalyzeResponse,
  type FeasibilityResponse,
  type RiskResponse,
} from '@/lib/api';
import type { QuoteSpan } from '@/lib/highlight';
import { cn } from '@/lib/utils';

function CountUpScore({ value }: { value: number }) {
  const hasAnimatedRef = useRef(false);
  const [display, setDisplay] = useState(() => {
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    return reduced || value === 0 ? value : 0;
  });

  useEffect(() => {
    if (hasAnimatedRef.current) {
      setDisplay(value);
      return;
    }
    hasAnimatedRef.current = true;

    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced || value <= 0) {
      setDisplay(value);
      return;
    }

    const duration = 380;
    const start = performance.now();
    let rafId = 0;

    const tick = () => {
      const elapsed = Math.max(0, performance.now() - start);
      const progress = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(eased * value * 100) / 100);
      if (progress < 1) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        setDisplay(value);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [value]);

  return <span className="font-mono tabular-nums">{display}</span>;
}

interface ParsedEvidence {
  quote: string;
  span: QuoteSpan | null;
}

interface ParsedDimension {
  key: string;
  score: number | null;
  reason: string;
  evidence: ParsedEvidence[];
}

interface ParsedRisk {
  overallScore: number;
  dimensions: ParsedDimension[];
  formulaText?: string;
  disclaimer?: string;
}

function parseRiskResponse(raw: RiskResponse | null): ParsedRisk | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const overallScore =
    typeof r.overall_score === 'number' && Number.isFinite(r.overall_score)
      ? r.overall_score
      : 0;

  const dimensions: ParsedDimension[] = [];
  if (r.dimensions && typeof r.dimensions === 'object') {
    for (const [key, val] of Object.entries(r.dimensions as Record<string, unknown>)) {
      if (!val || typeof val !== 'object') continue;
      const d = val as Record<string, unknown>;
      const score =
        typeof d.score === 'number' && Number.isFinite(d.score) ? d.score : null;
      const reason = typeof d.reason === 'string' ? d.reason : '';
      const evidence: ParsedEvidence[] = [];
      if (Array.isArray(d.evidence)) {
        for (const ev of d.evidence) {
          if (!ev || typeof ev !== 'object') continue;
          const e = ev as Record<string, unknown>;
          const quote = typeof e.quote === 'string' ? e.quote : '';
          let span: QuoteSpan | null = null;
          if (e.span && typeof e.span === 'object') {
            const s = e.span as Record<string, unknown>;
            if (
              typeof s.utf16_start === 'number' &&
              typeof s.utf16_end === 'number' &&
              Number.isFinite(s.utf16_start) &&
              Number.isFinite(s.utf16_end)
            ) {
              span = {
                text: quote,
                utf16_start: s.utf16_start,
                utf16_end: s.utf16_end,
              };
            }
          }
          if (quote || span) {
            evidence.push({ quote, span });
          }
        }
      }
      dimensions.push({ key, score, reason, evidence });
    }
  }

  return {
    overallScore,
    dimensions,
    formulaText: typeof r.formula_text === 'string' ? r.formula_text : undefined,
    disclaimer: typeof r.disclaimer === 'string' ? r.disclaimer : undefined,
  };
}

const KNOWN_DIMS = new Set([
  'vagueness',
  'budget_realism',
  'deadline_pressure',
  'ownership_gaps',
  'change_prone_wording',
  'contradictions',
]);

function getRiskLabel(
  score: number,
  t: (key: string) => string,
): { label: string; badgeClass: string; strokeClass: string; icon: typeof CheckCircle2 } {
  if (score < 25) {
    return {
      label: t('workspace.risk.levels.low'),
      badgeClass:
        'border-state-confirmed-border bg-state-confirmed-bg text-state-confirmed-fg',
      strokeClass: 'stroke-state-confirmed-fg',
      icon: CheckCircle2,
    };
  }
  if (score < 50) {
    return {
      label: t('workspace.risk.levels.moderate'),
      badgeClass:
        'border-state-unclear-border bg-state-unclear-bg text-state-unclear-fg',
      strokeClass: 'stroke-state-unclear-fg',
      icon: AlertTriangle,
    };
  }
  if (score < 75) {
    return {
      label: t('workspace.risk.levels.elevated'),
      badgeClass:
        'border-state-unclear-border bg-state-unclear-bg text-state-unclear-fg',
      strokeClass: 'stroke-state-unclear-fg',
      icon: AlertTriangle,
    };
  }
  return {
    label: t('workspace.risk.levels.high'),
    badgeClass:
      'border-state-missing-border bg-state-missing-bg text-state-missing-fg',
    strokeClass: 'stroke-state-missing-fg',
    icon: AlertCircle,
  };
}

interface RiskTabProps {
  analysis: AnalyzeResponse | null;
  feasibilityResult: FeasibilityResponse | null;
  result: RiskResponse | null;
  onResult: (result: RiskResponse | null) => void;
  onHighlightQuote: (key: string, quote: QuoteSpan) => void;
}

export function RiskTab({
  analysis,
  feasibilityResult,
  result,
  onResult,
  onHighlightQuote,
}: RiskTabProps) {
  const { t } = useTranslation();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);

  const parsed = parseRiskResponse(result);

  const handleRun = async () => {
    if (!analysis || loading) return;
    setLoading(true);
    setError(null);

    const a = analysis as Record<string, unknown>;
    const items = Array.isArray(a.items) ? (a.items as Record<string, unknown>[]) : [];
    const lexiconItems = Array.isArray(a.lexicon_items)
      ? (a.lexicon_items as Record<string, unknown>[])
      : [];
    const contradictions = Array.isArray(a.contradictions)
      ? (a.contradictions as Record<string, unknown>[])
      : [];

    const feasRoot =
      feasibilityResult && typeof feasibilityResult === 'object'
        ? (feasibilityResult as Record<string, unknown>)
        : null;
    const feasPayload =
      feasRoot?.feasibility && typeof feasRoot.feasibility === 'object'
        ? (feasRoot.feasibility as Record<string, unknown>)
        : feasRoot;

    try {
      const res = await api.risk({
        items,
        lexicon_items: lexiconItems,
        contradictions,
        feasibility: feasPayload ?? null,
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

  const gaugeRadius = 42;
  const gaugeCircumference = 2 * Math.PI * gaugeRadius;
  const clampedScore = parsed
    ? Math.max(0, Math.min(100, parsed.overallScore))
    : 0;
  const strokeDashoffset =
    gaugeCircumference - (clampedScore / 100) * gaugeCircumference;
  const riskMeta = parsed ? getRiskLabel(parsed.overallScore, t) : null;
  const RiskIcon = riskMeta?.icon ?? CheckCircle2;

  return (
    <div className="space-y-4">
      <div
        role="note"
        className="flex items-center gap-2 rounded-md border border-border bg-subtle px-3.5 py-2.5 text-body-sm font-medium text-ink-primary"
      >
        <Info className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
        <span>{t('workspace.risk.personNote')}</span>
      </div>

      <SectionCard
        title={t('workspace.risk.title')}
        subtitle={t('workspace.risk.subtitle')}
        actions={
          <Button
            type="button"
            size="sm"
            disabled={!analysis || loading}
            onClick={() => void handleRun()}
          >
            <Play className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {loading ? t('workspace.risk.running') : t('workspace.risk.run')}
            </span>
          </Button>
        }
      >
        {loading ? (
          <SkeletonBlock lines={4} showHeader={false} className="border-0 p-0" />
        ) : error ? (
          <ErrorState error={error} onRetry={() => void handleRun()} />
        ) : !parsed ? (
          <EmptyState
            title={t('workspace.risk.emptyTitle')}
            description={t('workspace.risk.emptyBody')}
          />
        ) : (
          <div className="space-y-6">
            {/* Overall 0-100 ring/gauge */}
            <div className="flex flex-wrap items-center gap-6 rounded-lg border border-border bg-subtle/40 p-4">
              <div className="relative flex h-28 w-28 shrink-0 items-center justify-center">
                <svg
                  viewBox="0 0 100 100"
                  className="h-28 w-28 -rotate-90"
                  role="img"
                  aria-label={`${t('workspace.risk.overallTitle')}: ${parsed.overallScore}`}
                >
                  <circle
                    cx="50"
                    cy="50"
                    r={gaugeRadius}
                    fill="none"
                    strokeWidth="8"
                    className="stroke-subtle"
                  />
                  <circle
                    cx="50"
                    cy="50"
                    r={gaugeRadius}
                    fill="none"
                    strokeWidth="8"
                    strokeLinecap="round"
                    strokeDasharray={gaugeCircumference}
                    strokeDashoffset={strokeDashoffset}
                    className={cn('transition-all duration-300', riskMeta?.strokeClass)}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-h2 font-semibold text-ink-primary">
                    <CountUpScore value={parsed.overallScore} />
                  </span>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-caption font-semibold uppercase tracking-wider text-ink-muted">
                  {t('workspace.risk.overallTitle')}
                </p>
                {riskMeta ? (
                  <span
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-body-sm font-medium',
                      riskMeta.badgeClass,
                    )}
                  >
                    <RiskIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{riskMeta.label}</span>
                  </span>
                ) : null}
              </div>
            </div>

            {/* Per-dimension bars */}
            <div className="space-y-3">
              <h3 className="text-body-sm font-semibold text-ink-primary">
                {t('workspace.risk.dimensionsTitle')}
              </h3>

              {parsed.dimensions.map((dim) => {
                const dimTitle = KNOWN_DIMS.has(dim.key)
                  ? t(`workspace.risk.dimensionNames.${dim.key}`)
                  : dim.key;

                return (
                  <div
                    key={dim.key}
                    className="rounded-md border border-border bg-canvas/60 p-3.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-body-sm font-medium text-ink-primary">
                        {dimTitle}
                      </span>
                      {dim.score === null ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-border bg-subtle px-2.5 py-0.5 text-caption font-medium text-ink-muted">
                          <HelpCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>{t('workspace.risk.notEnoughData')}</span>
                        </span>
                      ) : (
                        <span className="font-mono text-body-sm font-semibold text-ink-primary">
                          <CountUpScore value={dim.score} />
                        </span>
                      )}
                    </div>

                    {dim.score !== null ? (
                      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-subtle">
                        <div
                          style={{ width: `${Math.min(100, Math.max(0, dim.score))}%` }}
                          className="h-full rounded-full bg-accent transition-all duration-300"
                        />
                      </div>
                    ) : null}

                    {dim.reason ? (
                      <p className="mt-2 text-caption text-ink-secondary">{dim.reason}</p>
                    ) : null}

                    {dim.evidence.length > 0 ? (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {dim.evidence.map((ev, idx) =>
                          ev.span ? (
                            <button
                              key={idx}
                              type="button"
                              onClick={() =>
                                onHighlightQuote(`risk-${dim.key}-${idx}`, ev.span!)
                              }
                              className="inline-flex items-center gap-1 rounded-sm border border-border bg-subtle px-2 py-0.5 text-caption font-medium text-accent transition-colors hover:bg-accent-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            >
                              <Quote className="h-3 w-3 shrink-0" aria-hidden="true" />
                              <span>“{ev.quote}”</span>
                            </button>
                          ) : (
                            <span
                              key={idx}
                              className="inline-flex items-center gap-1 rounded-sm border border-border bg-subtle px-2 py-0.5 text-caption text-ink-secondary"
                            >
                              “{ev.quote}”
                            </span>
                          ),
                        )}
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>

            {/* Formula & Disclaimer */}
            {(parsed.formulaText || parsed.disclaimer) ? (
              <div className="space-y-2 rounded-md border border-border bg-subtle/60 p-3.5 text-caption text-ink-secondary">
                {parsed.formulaText ? (
                  <p>
                    <strong className="font-semibold text-ink-primary">
                      {t('workspace.risk.formulaLabel')}:{' '}
                    </strong>
                    <span className="font-mono">{parsed.formulaText}</span>
                  </p>
                ) : null}
                {parsed.disclaimer ? (
                  <p>
                    <strong className="font-semibold text-ink-primary">
                      {t('workspace.risk.disclaimerLabel')}:{' '}
                    </strong>
                    <span>{parsed.disclaimer}</span>
                  </p>
                ) : null}
              </div>
            ) : null}
          </div>
        )}
      </SectionCard>
    </div>
  );
}
