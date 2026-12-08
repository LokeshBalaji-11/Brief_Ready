import * as m from 'motion/react-m';
import { useTranslation } from 'react-i18next';
import { EmptyState } from '@/components/shared/EmptyState';
import { StateBadge, type EvidenceState } from '@/components/shared/StateBadge';
import type { ExtractedItem } from '@/lib/highlight';
import { cn } from '@/lib/utils';

interface ItemsTabProps {
  items: ExtractedItem[];
  selectedItemId: string | null;
  onSelectItem: (id: string) => void;
}

const GROUP_ORDER: {
  state: EvidenceState;
  labelKey: 'states.confirmed' | 'states.unclear' | 'states.missing';
}[] = [
  { state: 'confirmed', labelKey: 'states.confirmed' },
  { state: 'unclear', labelKey: 'states.unclear' },
  { state: 'missing', labelKey: 'states.missing' },
];

function formatSourceLabel(source: string, t: (key: string) => string): string {
  const normalized = source.toLowerCase();
  if (normalized === 'lexicon') return t('workspace.items.sources.lexicon');
  if (normalized === 'client_answer' || normalized === 'client' || normalized === 'intake') {
    return t('workspace.items.sources.clientAnswer');
  }
  if (normalized === 'ai') return t('workspace.items.sources.ai');
  return source;
}

export function ItemsTab({ items, selectedItemId, onSelectItem }: ItemsTabProps) {
  const { t } = useTranslation();

  if (items.length === 0) {
    return (
      <EmptyState
        title={t('workspace.items.emptyTitle')}
        description={t('workspace.items.emptyBody')}
      />
    );
  }

  let runningIndex = 0;

  return (
    <div className="space-y-6">
      {GROUP_ORDER.map((group) => {
        const groupItems = items.filter((item) => item.status === group.state);
        if (groupItems.length === 0) return null;

        return (
          <section key={group.state} aria-label={t(group.labelKey)} className="space-y-2.5">
            <div className="flex items-center justify-between border-b border-border pb-1.5">
              <h3 className="text-body-sm font-semibold text-ink-primary">
                {t(group.labelKey)}
              </h3>
              <span className="font-mono text-caption text-ink-muted">
                {groupItems.length}
              </span>
            </div>

            <div className="space-y-2">
              {groupItems.map((item) => {
                const animIndex = runningIndex;
                runningIndex += 1;
                const shouldAnimate = animIndex < 8;
                const isSelected = selectedItemId === item.id;
                const noteText = item.note ?? item.title;

                return (
                  <m.button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectItem(item.id)}
                    aria-pressed={isSelected}
                    initial={shouldAnimate ? { opacity: 0, y: 6 } : false}
                    animate={{ opacity: 1, y: 0 }}
                    transition={
                      shouldAnimate
                        ? {
                            duration: 0.24,
                            delay: animIndex * 0.04,
                            ease: [0.16, 1, 0.3, 1],
                          }
                        : undefined
                    }
                    className={cn(
                      'w-full rounded-md border p-3.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      isSelected
                        ? 'border-accent bg-accent-soft/35 shadow-soft'
                        : 'border-border bg-surface hover:bg-subtle/60',
                    )}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <StateBadge state={item.status} />
                      <span className="inline-flex items-center rounded-sm border border-border bg-subtle px-2 py-0.5 text-caption font-medium text-ink-secondary">
                        {formatSourceLabel(item.source, t)}
                      </span>
                    </div>

                    <p className="mt-2 text-body-sm font-medium text-ink-primary">
                      {noteText}
                    </p>

                    {item.quote ? (
                      <p className="mt-1.5 font-sans text-caption text-ink-secondary">
                        “{item.quote.text}”
                      </p>
                    ) : (
                      <p className="mt-1.5 text-caption text-ink-muted">
                        {t('workspace.items.noQuote')}
                      </p>
                    )}
                  </m.button>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
