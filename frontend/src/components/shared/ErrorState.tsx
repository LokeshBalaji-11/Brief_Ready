import { AlertTriangle, RefreshCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import type { ApiError } from '@/lib/api';
import { cn } from '@/lib/utils';

interface ErrorStateProps {
  error: Pick<ApiError, 'code' | 'title' | 'detail'> | { code?: string; title?: string; detail?: string };
  onRetry?: () => void;
  className?: string;
}

export function ErrorState({ error, onRetry, className }: ErrorStateProps) {
  const { t } = useTranslation();
  const code = error.code || 'UNKNOWN_ERROR';
  const isNoAiBlocked = code === 'PRIVACY_MODE_NO_AI';

  const displayTitle = isNoAiBlocked
    ? t('errors.privacyModeNoAi.title')
    : (error.title || t('errors.defaultTitle'));
  const displayDetail = isNoAiBlocked
    ? t('errors.privacyModeNoAi.detail')
    : (error.detail || t('errors.defaultBody'));

  return (
    <div
      role="alert"
      className={cn(
        'rounded-lg border border-danger-border bg-danger-bg p-5 text-danger-fg',
        className,
      )}
    >
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-h3 font-semibold">{displayTitle}</h3>
            <span className="inline-flex items-center rounded-sm border border-danger-border bg-surface/80 px-2 py-0.5 font-mono text-caption text-danger-fg">
              {t('errors.codeLabel')}: {code}
            </span>
          </div>
          <p className="text-body-sm opacity-90">{displayDetail}</p>
          {onRetry ? (
            <div className="pt-1">
              <Button variant="secondary" size="sm" onClick={onRetry}>
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t('common.retry')}</span>
              </Button>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
