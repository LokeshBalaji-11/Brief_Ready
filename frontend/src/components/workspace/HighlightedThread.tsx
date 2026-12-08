import { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import type { ThreadMessage } from '@/lib/api';
import { segmentTextByAnnotations, type QuoteSpan } from '@/lib/highlight';
import { cn } from '@/lib/utils';

interface HighlightedThreadProps {
  messages: ThreadMessage[];
  activeSpans: QuoteSpan[];
  activeKey: string | null;
}

export function HighlightedThread({
  messages,
  activeSpans,
  activeKey,
}: HighlightedThreadProps) {
  const markRef = useRef<HTMLElement | null>(null);
  const [manualOpenIds, setManualOpenIds] = useState<Record<string, boolean>>({});

  const activeMessageIds = new Set(
    activeSpans.map((s) => s.message_id).filter((id): id is string => Boolean(id)),
  );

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

  // Compute concatenated UTF-16 offsets matching backend/app/services/extraction.py
  let cursor = 0;
  const msgLayouts = messages.map((msg) => {
    const prefix = `${msg.speaker}: `;
    const fullLine = `${prefix}${msg.text}`;
    const start = cursor;
    const bodyStart = start + prefix.length;
    const end = start + fullLine.length;
    cursor = end + 1; // +1 for '\n'
    return { msg, start, bodyStart, end };
  });

  return (
    <div
      data-testid="thread-source-messages"
      className="flex min-h-[220px] flex-1 flex-col gap-2 overflow-y-auto rounded-md border border-border bg-canvas p-3 lg:max-h-[460px] lg:min-h-[340px]"
    >
      {msgLayouts.map(({ msg, bodyStart, end }) => {
        const hasActiveSpan = activeMessageIds.has(msg.id);
        const isOpen = hasActiveSpan || (manualOpenIds[msg.id] ?? true);

        const localSpans: QuoteSpan[] = activeSpans
          .filter((span) => span.message_id === msg.id)
          .map((span) => {
            if (span.utf16_start >= bodyStart && span.utf16_end <= end) {
              return {
                ...span,
                utf16_start: span.utf16_start - bodyStart,
                utf16_end: span.utf16_end - bodyStart,
              };
            }
            return span;
          });

        const segments = segmentTextByAnnotations(msg.text, localSpans, []);

        return (
          <div
            key={msg.id}
            data-testid={`thread-message-${msg.id}`}
            className={cn(
              'rounded-md border p-2.5 transition-colors',
              hasActiveSpan
                ? 'border-accent/60 bg-accent-soft/20'
                : 'border-border bg-subtle/40',
            )}
          >
            <button
              type="button"
              aria-expanded={isOpen}
              onClick={() =>
                setManualOpenIds((prev) => ({
                  ...prev,
                  [msg.id]: !(prev[msg.id] ?? true),
                }))
              }
              className="flex w-full items-center justify-between gap-2 text-left"
            >
              <div className="flex items-center gap-2">
                <span className="rounded-sm bg-subtle px-1.5 py-0.5 font-mono text-caption font-semibold text-ink-primary">
                  {msg.id}
                </span>
                <span className="text-caption font-semibold text-ink-secondary">{msg.speaker}</span>
              </div>
              {isOpen ? (
                <ChevronDown className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
              )}
            </button>

            {isOpen ? (
              <div className="mt-2 whitespace-pre-wrap break-words font-sans text-body-sm text-ink-primary">
                {segments.map((seg) => {
                  const segKey = `${msg.id}-${seg.start}-${seg.end}-${seg.isActive ? 'active' : 'plain'}`;
                  if (seg.isActive) {
                    return (
                      <mark
                        key={segKey}
                        ref={markRef}
                        className="rounded-sm bg-accent-soft px-0.5 text-ink-primary ring-1 ring-accent/40"
                      >
                        {seg.text}
                      </mark>
                    );
                  }
                  return <span key={segKey}>{seg.text}</span>;
                })}
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
