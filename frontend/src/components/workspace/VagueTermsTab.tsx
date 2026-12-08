import { Tag } from 'lucide-react';
import * as m from 'motion/react-m';
import { useTranslation } from 'react-i18next';
import { EmptyState } from '@/components/shared/EmptyState';
import type { LexiconItem } from '@/lib/highlight';
import { cn } from '@/lib/utils';

interface VagueTermsTabProps {
  items: LexiconItem[];
  selectedKey: string | null;
  onSelect: (item: LexiconItem) => void;
}

export function VagueTermsTab({ items, selectedKey, onSelect }: VagueTermsTabProps) {
  const { t } = useTranslation();

  if (items.length === 0) {
    return (
      <EmptyState
        title={t('workspace.lexicon.emptyTitle')}
        description={t('workspace.lexicon.emptyBody')}
      />
    );
  }

  return (
    <div className="space-y-2.5">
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
              'flex w-full items-center justify-between gap-3 rounded-md border p-3.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              isSelected
                ? 'border-accent bg-accent-soft/35 shadow-soft'
                : 'border-border bg-surface hover:bg-subtle/60',
            )}
          >
            <div className="min-w-0 space-y-1">
              <p className="font-sans text-body-sm font-medium text-ink-primary">
                “{item.term}”
              </p>
              <p className="text-caption text-ink-muted">
                {t('workspace.items.selectHint')}
              </p>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-state-unclear-border bg-state-unclear-bg px-2.5 py-0.5 text-caption font-medium text-state-unclear-fg">
              <Tag className="h-3 w-3" aria-hidden="true" />
              <span>{item.category}</span>
            </span>
          </m.button>
        );
      })}
    </div>
  );
}
