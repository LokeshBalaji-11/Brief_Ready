import { useCallback, useEffect, useState } from 'react';
import { Calendar, Cpu, FileCheck, ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { EmptyState } from '@/components/shared/EmptyState';
import { ErrorState } from '@/components/shared/ErrorState';
import { PageTransition } from '@/components/shared/MotionShell';
import { SectionCard } from '@/components/shared/SectionCard';
import { SkeletonBlock } from '@/components/shared/SkeletonBlock';
import { StateBadge, type EvidenceState } from '@/components/shared/StateBadge';
import { api, ApiError, type TrustReportResponse } from '@/lib/api';
import { parseTrustReport } from '@/lib/trustReport';
import { cn } from '@/lib/utils';

export function TrustPage() {
  const { t } = useTranslation();
  const [rawReport, setRawReport] = useState<TrustReportResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ApiError | null>(null);

  const loadReport = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.trustReport();
      setRawReport(data);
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
  }, [t]);

  useEffect(() => {
    void loadReport();
  }, [loadReport]);

  const parsed = rawReport ? parseTrustReport(rawReport) : null;

  const stateRows: {
    state: EvidenceState;
    count: number;
    barClass: string;
  }[] = parsed?.countsPerState
    ? [
        {
          state: 'confirmed',
          count: parsed.countsPerState.confirmed,
          barClass: 'bg-state-confirmed-fg',
        },
        {
          state: 'unclear',
          count: parsed.countsPerState.unclear,
          barClass: 'bg-state-unclear-fg',
        },
        {
          state: 'missing',
          count: parsed.countsPerState.missing,
          barClass: 'bg-state-missing-fg',
        },
      ]
    : [];

  const maxStateCount = Math.max(1, ...stateRows.map((r) => r.count));

  return (
    <PageTransition>
      <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6 sm:py-12">
        <header className="space-y-2">
          <h1 className="text-h1 text-ink-primary">{t('routes.trust.title')}</h1>
          <p className="text-body text-ink-secondary">{t('routes.trust.subtitle')}</p>
        </header>

        {loading ? (
          <SectionCard>
            <SkeletonBlock lines={5} showHeader={false} className="border-0 p-0" />
          </SectionCard>
        ) : error ? (
          <ErrorState error={error} onRetry={() => void loadReport()} />
        ) : !parsed || parsed.status === 'no_evaluation_run_yet' ? (
          <SectionCard
            title={t('routes.trust.title')}
            subtitle={t('routes.trust.description')}
            actions={<ShieldCheck className="h-5 w-5 text-accent" aria-hidden="true" />}
          >
            <EmptyState
              title={t('routes.trust.noEvalTitle')}
              description={parsed?.message || t('routes.trust.noEvalBody')}
            />
          </SectionCard>
        ) : (
          <div className="space-y-6">
            {/* Metadata & key metrics */}
            <SectionCard
              title={t('routes.trust.title')}
              subtitle={t('routes.trust.description')}
              actions={<StateBadge state="confirmed" />}
            >
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {parsed.date ? (
                  <div className="rounded-md border border-border bg-subtle/50 p-3.5">
                    <div className="flex items-center gap-1.5 text-caption text-ink-muted">
                      <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{t('routes.trust.dateLabel')}</span>
                    </div>
                    <p className="mt-1 font-mono text-body-sm font-medium text-ink-primary">
                      {parsed.date}
                    </p>
                  </div>
                ) : null}

                {parsed.model ? (
                  <div className="rounded-md border border-border bg-subtle/50 p-3.5">
                    <div className="flex items-center gap-1.5 text-caption text-ink-muted">
                      <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{t('routes.trust.modelLabel')}</span>
                    </div>
                    <p className="mt-1 font-mono text-body-sm font-medium text-ink-primary">
                      {parsed.model}
                    </p>
                  </div>
                ) : null}

                {parsed.verifiedQuoteRate !== undefined ? (
                  <div className="rounded-md border border-border bg-subtle/50 p-3.5">
                    <div className="flex items-center gap-1.5 text-caption text-ink-muted">
                      <FileCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{t('routes.trust.verifiedRateLabel')}</span>
                    </div>
                    <p className="mt-1 font-mono text-h2 text-ink-primary">
                      {parsed.verifiedQuoteRate}%
                    </p>
                  </div>
                ) : null}

                {parsed.droppedItems !== undefined ? (
                  <div className="rounded-md border border-border bg-subtle/50 p-3.5">
                    <div className="flex items-center gap-1.5 text-caption text-ink-muted">
                      <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{t('routes.trust.droppedItemsLabel')}</span>
                    </div>
                    <p className="mt-1 font-mono text-h2 text-ink-primary">
                      {parsed.droppedItems}
                    </p>
                  </div>
                ) : null}
              </div>
            </SectionCard>

            {/* Counts per state chart */}
            {stateRows.length > 0 ? (
              <SectionCard title={t('routes.trust.stateCountsTitle')}>
                <div className="space-y-3" role="list" aria-label={t('routes.trust.stateCountsTitle')}>
                  {stateRows.map((row) => {
                    const widthPct = Math.round((row.count / maxStateCount) * 100);
                    return (
                      <div key={row.state} role="listitem" className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <StateBadge state={row.state} />
                          <span className="font-mono text-body-sm font-semibold text-ink-primary">
                            {row.count}
                          </span>
                        </div>
                        <div className="h-2.5 w-full overflow-hidden rounded-full bg-subtle">
                          <div
                            style={{ width: `${widthPct}%` }}
                            className={cn('h-full rounded-full transition-all', row.barClass)}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </SectionCard>
            ) : null}

            {/* Per-language results chart */}
            {parsed.perLanguageResults.length > 0 ? (
              <SectionCard title={t('routes.trust.perLanguageTitle')}>
                <div
                  className="space-y-3"
                  role="list"
                  aria-label={t('routes.trust.perLanguageTitle')}
                >
                  {parsed.perLanguageResults.map((entry) => {
                    const barValue = entry.verifiedRate ?? entry.count ?? 0;
                    const maxLang =
                      entry.verifiedRate !== undefined
                        ? 100
                        : Math.max(1, ...parsed.perLanguageResults.map((r) => r.count ?? 0));
                    const widthPct = Math.min(100, Math.round((barValue / maxLang) * 100));

                    return (
                      <div key={entry.language} role="listitem" className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-body-sm">
                          <span className="font-medium uppercase text-ink-primary">
                            {entry.language}
                          </span>
                          <span className="font-mono text-ink-secondary">
                            {entry.verifiedRate !== undefined
                              ? `${entry.verifiedRate}%`
                              : entry.count}
                          </span>
                        </div>
                        <div className="h-2.5 w-full overflow-hidden rounded-full bg-subtle">
                          <div
                            style={{ width: `${widthPct}%` }}
                            className="h-full rounded-full bg-accent transition-all"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </SectionCard>
            ) : null}

            {parsed.rawMarkdown ? (
              <SectionCard title={t('routes.trust.rawReportTitle')}>
                <pre className="overflow-x-auto rounded-md border border-border bg-subtle p-4 font-mono text-caption text-ink-primary">
                  {parsed.rawMarkdown}
                </pre>
              </SectionCard>
            ) : null}
          </div>
        )}
      </div>
    </PageTransition>
  );
}
