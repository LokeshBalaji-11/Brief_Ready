import { Lock } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';

interface NotBuiltYetProps {
  tabName: string;
  className?: string;
}

export function NotBuiltYet({ tabName, className }: NotBuiltYetProps) {
  const { t } = useTranslation();

  return (
    <div
      aria-disabled="true"
      className={cn(
        'flex flex-col items-center justify-center rounded-lg border border-dashed border-border-strong bg-subtle/50 px-6 py-14 text-center opacity-80 select-none',
        className,
      )}
    >
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full border border-border bg-surface text-ink-muted">
        <Lock className="h-5 w-5" aria-hidden="true" />
      </div>
      <span className="mb-2 inline-flex items-center rounded-full border border-border bg-surface px-2.5 py-0.5 text-caption font-medium text-ink-muted">
        {t('common.notBuiltYetTitle')}
      </span>
      <h3 className="text-h3 text-ink-secondary">{tabName}</h3>
      <p className="mt-1.5 max-w-md text-body-sm text-ink-muted">
        {t('common.notBuiltYetBody', { tab: tabName })}
      </p>
    </div>
  );
}
