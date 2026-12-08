import { useCallback, useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ErrorState } from '@/components/shared/ErrorState';
import { PageTransition } from '@/components/shared/MotionShell';
import { SectionCard } from '@/components/shared/SectionCard';
import { SkeletonBlock } from '@/components/shared/SkeletonBlock';
import { StateBadge } from '@/components/shared/StateBadge';
import { api, ApiError, type TrustReportResponse } from '@/lib/api';

export function TrustPage() {
  const { t } = useTranslation();
  const [report, setReport] = useState<TrustReportResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ApiError | null>(null);

  const loadReport = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.trustReport();
      setReport(data);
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

  return (
    <PageTransition>
      <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6 sm:py-12">
        <header className="space-y-2">
          <h1 className="text-h1 text-ink-primary">{t('routes.trust.title')}</h1>
          <p className="text-body text-ink-secondary">{t('routes.trust.subtitle')}</p>
        </header>

        <SectionCard
          title={t('routes.trust.title')}
          subtitle={t('routes.trust.description')}
          actions={
            !loading && !error ? (
              <StateBadge state="confirmed" />
            ) : (
              <ShieldCheck className="h-5 w-5 text-accent" aria-hidden="true" />
            )
          }
        >
          {loading ? (
            <SkeletonBlock lines={4} showHeader={false} className="border-0 p-0" />
          ) : error ? (
            <ErrorState error={error} onRetry={() => void loadReport()} />
          ) : (
            <pre className="overflow-x-auto rounded-md border border-border bg-subtle p-4 font-mono text-caption text-ink-primary">
              {JSON.stringify(report, null, 2)}
            </pre>
          )}
        </SectionCard>
      </div>
    </PageTransition>
  );
}
