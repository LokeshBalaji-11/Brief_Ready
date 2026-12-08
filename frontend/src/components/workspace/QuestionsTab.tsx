import { AlertCircle, CircleDot, Info, Link2, MinusCircle } from 'lucide-react';
import * as m from 'motion/react-m';
import { useTranslation } from 'react-i18next';
import { CopyButton } from '@/components/shared/CopyButton';
import { EmptyState } from '@/components/shared/EmptyState';
import { SectionCard } from '@/components/shared/SectionCard';
import type { ExtractedItem, ExtractedQuestion } from '@/lib/highlight';
import { cn } from '@/lib/utils';

interface QuestionsTabProps {
  questions: ExtractedQuestion[];
  items: ExtractedItem[];
  editedQuestions: Record<string, string>;
  onUpdateQuestion: (key: string, value: string) => void;
  onHighlightItem: (item: ExtractedItem) => void;
}

function PriorityBadge({ priority }: { priority: number }) {
  const { t } = useTranslation();

  if (priority <= 1) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-state-missing-border bg-state-missing-bg px-2.5 py-0.5 text-caption font-medium text-state-missing-fg">
        <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{t('workspace.questions.priorityHigh', { priority })}</span>
      </span>
    );
  }

  if (priority === 2) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-state-unclear-border bg-state-unclear-bg px-2.5 py-0.5 text-caption font-medium text-state-unclear-fg">
        <MinusCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{t('workspace.questions.priorityMedium', { priority })}</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-border bg-subtle px-2.5 py-0.5 text-caption font-medium text-ink-secondary">
      <CircleDot className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{t('workspace.questions.priorityLow', { priority })}</span>
    </span>
  );
}

export function QuestionsTab({
  questions,
  items,
  editedQuestions,
  onUpdateQuestion,
  onHighlightItem,
}: QuestionsTabProps) {
  const { t } = useTranslation();

  if (questions.length === 0) {
    return (
      <EmptyState
        title={t('workspace.questions.emptyTitle')}
        description={t('workspace.questions.emptyBody')}
      />
    );
  }

  const allText = questions
    .map((q, idx) => `${idx + 1}. ${editedQuestions[q.key] ?? q.question}`)
    .join('\n');

  return (
    <div className="space-y-4">
      <div
        role="status"
        className="flex items-center gap-2 rounded-md border border-border bg-subtle px-3.5 py-2.5 text-body-sm font-medium text-ink-primary"
      >
        <Info className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
        <span>{t('workspace.questions.draftBanner')}</span>
      </div>

      <SectionCard
        title={t('workspace.questions.title')}
        actions={
          <CopyButton value={allText} label={t('workspace.questions.copyAll')} />
        }
      >
        <div className="space-y-3">
          {questions.map((q, idx) => {
            const currentText = editedQuestions[q.key] ?? q.question;
            const linkedItem = items.find((item) => item.id === q.item_id) ?? null;
            const shouldAnimate = idx < 8;
            const inputId = `question-input-${q.key}`;

            return (
              <m.div
                key={q.key}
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
                className="rounded-md border border-border bg-canvas/60 p-3.5"
              >
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <PriorityBadge priority={q.priority} />
                    {linkedItem ? (
                      <button
                        type="button"
                        onClick={() => onHighlightItem(linkedItem)}
                        className={cn(
                          'inline-flex items-center gap-1 rounded-sm border border-border bg-surface px-2 py-0.5 text-caption font-medium text-accent transition-colors hover:bg-accent-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                        )}
                      >
                        <Link2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span>{linkedItem.title || linkedItem.id}</span>
                      </button>
                    ) : null}
                  </div>

                  <CopyButton value={currentText} />
                </div>

                <label htmlFor={inputId} className="sr-only">
                  {t('workspace.questions.questionLabel', { index: idx + 1 })}
                </label>
                <textarea
                  id={inputId}
                  rows={2}
                  value={currentText}
                  onChange={(e) => onUpdateQuestion(q.key, e.target.value)}
                  className="w-full resize-y rounded-sm border border-border bg-surface px-3 py-2 font-sans text-body-sm text-ink-primary focus:outline-none focus:ring-2 focus-visible:ring-ring"
                />
              </m.div>
            );
          })}
        </div>
      </SectionCard>
    </div>
  );
}
