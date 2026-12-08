import type { ReactNode } from 'react';
import { FileSearch } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';

interface EmptyStateProps {
  title?: string;
  description?: string;
  icon?: ReactNode;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({
  title,
  description,
  icon,
  action,
  className,
}: EmptyStateProps) {
  const { t } = useTranslation();

  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-lg border border-dashed border-border-strong bg-surface/60 px-6 py-12 text-center',
        className,
      )}
    >
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full border border-border bg-subtle text-ink-secondary">
        {icon ?? <FileSearch className="h-5 w-5" aria-hidden="true" />}
      </div>
      <h3 className="text-h3 text-ink-primary">{title ?? t('empty.defaultTitle')}</h3>
      <p className="mt-1.5 max-w-md text-body-sm text-ink-secondary">
        {description ?? t('empty.defaultBody')}
      </p>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}
