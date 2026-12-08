import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import {
  segmentTextByAnnotations,
  type LexiconItem,
  type QuoteSpan,
} from '@/lib/highlight';
import { cn } from '@/lib/utils';

interface HighlightedTextProps {
  text: string;
  activeSpans: QuoteSpan[];
  lexiconItems?: LexiconItem[];
  activeKey: string | null;
  className?: string;
}

export function HighlightedText({
  text,
  activeSpans,
  lexiconItems = [],
  activeKey,
  className,
}: HighlightedTextProps) {
  const { t } = useTranslation();
  const markRef = useRef<HTMLElement | null>(null);

  const segments = segmentTextByAnnotations(text, activeSpans, lexiconItems);

  useEffect(() => {
    const el = markRef.current;
    if (!el || typeof el.scrollIntoView !== 'function') return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    el.scrollIntoView({
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
      block: 'center',
    });
  }, [activeKey, activeSpans]);

  return (
    <div
      data-testid="verbatim-source-text"
      className={cn(
        'min-h-[220px] flex-1 overflow-y-auto whitespace-pre-wrap break-words rounded-md border border-border bg-canvas p-3.5 font-sans text-body text-ink-primary lg:max-h-[460px] lg:min-h-[340px]',
        className,
      )}
    >
      {segments.map((seg) => {
        const key = `${seg.start}-${seg.end}-${seg.isActive ? activeKey ?? 'active' : 'plain'}`;

        const inner = seg.lexicon ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <span
                tabIndex={0}
                data-testid="lexicon-hit"
                className="cursor-help rounded-sm underline decoration-dotted decoration-2 decoration-state-unclear-fg underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {seg.text}
                {seg.isLexiconEnd ? (
                  <span className="ml-1 inline-flex items-center rounded-sm border border-state-unclear-border bg-state-unclear-bg px-1 py-0 align-baseline text-[11px] font-medium leading-tight text-state-unclear-fg">
                    {t('workspace.lexicon.tag')}
                  </span>
                ) : null}
              </span>
            </TooltipTrigger>
            <TooltipContent>
              {t('workspace.lexicon.categoryLabel')}: {seg.lexicon.category}
            </TooltipContent>
          </Tooltip>
        ) : (
          seg.text
        );

        if (seg.isActive) {
          return (
            <mark
              key={key}
              ref={seg.isFirstActive ? markRef : undefined}
              className="quote-highlight-sweep inline-block rounded-sm bg-accent-soft px-0.5 text-ink-primary ring-1 ring-accent/40"
            >
              {inner}
            </mark>
          );
        }

        return <span key={key}>{inner}</span>;
      })}
    </div>
  );
}
