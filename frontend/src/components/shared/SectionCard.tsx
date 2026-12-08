import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface SectionCardProps {
  title?: string;
  subtitle?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}

export function SectionCard({
  title,
  subtitle,
  actions,
  children,
  className,
}: SectionCardProps) {
  return (
    <section
      className={cn(
        'glass-panel rounded-2xl p-5 shadow-card transition-all duration-300 ease-out sm:p-6',
        className,
      )}
    >
      {(title || subtitle || actions) ? (
        <header className="mb-4 flex flex-wrap items-start justify-between gap-3 border-b border-border/70 pb-4 dark:border-white/[0.1]">
          <div className="space-y-1">
            {title ? <h2 className="text-h3 text-ink-primary">{title}</h2> : null}
            {subtitle ? <p className="text-body-sm text-ink-secondary">{subtitle}</p> : null}
          </div>
          {actions ? <div className="flex items-center gap-2">{actions}</div> : null}
        </header>
      ) : null}
      <div>{children}</div>
    </section>
  );
}
