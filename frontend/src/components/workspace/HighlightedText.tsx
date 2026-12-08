import { useEffect, useRef } from 'react';
import { splitByUtf16Span, type QuoteSpan } from '@/lib/highlight';
import { cn } from '@/lib/utils';

interface HighlightedTextProps {
  text: string;
  activeQuote: QuoteSpan | null;
  activeKey: string | null;
  className?: string;
}

export function HighlightedText({
  text,
  activeQuote,
  activeKey,
  className,
}: HighlightedTextProps) {
  const markRef = useRef<HTMLElement | null>(null);

  const split = activeQuote
    ? splitByUtf16Span(text, activeQuote.utf16_start, activeQuote.utf16_end)
    : null;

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
  }, [activeKey, activeQuote?.utf16_start, activeQuote?.utf16_end]);

  return (
    <div
      data-testid="verbatim-source-text"
      className={cn(
        'min-h-[220px] flex-1 overflow-y-auto whitespace-pre-wrap break-words rounded-md border border-border bg-canvas p-3.5 font-sans text-body text-ink-primary lg:max-h-[460px] lg:min-h-[340px]',
        className,
      )}
    >
      {split ? (
        <>
          {split.before}
          <mark
            key={activeKey ?? `${activeQuote?.utf16_start}-${activeQuote?.utf16_end}`}
            ref={markRef}
            className="quote-highlight-sweep inline-block rounded-sm bg-accent-soft px-0.5 text-ink-primary ring-1 ring-accent/40"
          >
            {split.match}
          </mark>
          {split.after}
        </>
      ) : (
        text
      )}
    </div>
  );
}
