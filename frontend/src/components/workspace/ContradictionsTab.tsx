import { AlertTriangle } from 'lucide-react';
import * as m from 'motion/react-m';
import { useTranslation } from 'react-i18next';
import { EmptyState } from '@/components/shared/EmptyState';
import { StateBadge } from '@/components/shared/StateBadge';
import type { ContradictionItem } from '@/lib/highlight';
import { cn } from '@/lib/utils';

interface ContradictionsTabProps {
  items: ContradictionItem[];
  selectedKey: string | null;
  onSelect: (item: ContradictionItem) => void;
}

export function ContradictionsTab({
  items,
  selectedKey,
  onSelect,
}: ContradictionsTabProps) {
  const { t } = useTranslation();

  if (items.length === 0) {
    return (
      <EmptyState
        title={t('workspace.contradictions.emptyTitle')}
        description={t('workspace.contradictions.emptyBody')}
      />
    );
  }

  return (
    <div className="space-y-3">
      {items.map((item, idx) => {
        const isSelected = selectedKey === item.id;
        const shouldAnimate = idx < 8;

        return (
          <m.button
            key={item.id}
            type="button"
            onClick={() => onSelect(item)}
            aria-pressed={isSelected}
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
              'w-full space-y-3 rounded-md border p-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              isSelected
                ? 'border-accent bg-accent-soft/35 shadow-soft'
                : 'border-border bg-surface hover:bg-subtle/60',
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <StateBadge
                state="unclear"
                label={t('workspace.contradictions.title')}
              />
              <AlertTriangle
                className="h-4 w-4 text-state-unclear-fg"
                aria-hidden="true"
              />
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              <div className="rounded-sm border border-border bg-subtle/60 p-2.5">
                <p className="text-caption font-medium text-ink-muted">
                  {t('workspace.contradictions.quote1Label')}
                </p>
                <p className="mt-1 font-sans text-body-sm text-ink-primary">
                  “{item.quote1}”
                </p>
              </div>
              <div className="rounded-sm border border-border bg-subtle/60 p-2.5">
                <p className="text-caption font-medium text-ink-muted">
                  {t('workspace.contradictions.quote2Label')}
                </p>
                <p className="mt-1 font-sans text-body-sm text-ink-primary">
                  “{item.quote2}”
                </p>
              </div>
            </div>
          </m.button>
        );
      })}
    </div>
  );
}
