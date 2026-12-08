import { useEffect, useRef, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';

function CountUpNumber({ value }: { value: number }) {
  const hasAnimatedRef = useRef(false);
  const [display, setDisplay] = useState(() => {
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    return reduced || value === 0 ? value : 0;
  });

  useEffect(() => {
    if (hasAnimatedRef.current) {
      setDisplay(value);
      return;
    }
    hasAnimatedRef.current = true;

    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced || value <= 0) {
      setDisplay(value);
      return;
    }

    const duration = 360;
    const start = performance.now();
    let rafId = 0;

    const tick = () => {
      const elapsed = Math.max(0, performance.now() - start);
      const progress = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(eased * value));
      if (progress < 1) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        setDisplay(value);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [value]);

  return <span className="font-mono tabular-nums">{display}</span>;
}

interface VerificationCardProps {
  validatedCount: number;
  droppedCount: number;
  className?: string;
}

export function VerificationCard({
  validatedCount,
  droppedCount,
  className,
}: VerificationCardProps) {
  const { t } = useTranslation();

  return (
    <section
      aria-label={t('workspace.verification.title')}
      className={cn(
        'rounded-md border border-border bg-subtle/60 p-4',
        className,
      )}
    >
      <div className="mb-3 flex items-center gap-2 text-body-sm font-semibold text-ink-primary">
        <ShieldCheck className="h-4 w-4 text-accent" aria-hidden="true" />
        <span>{t('workspace.verification.title')}</span>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-sm border border-border bg-surface px-3 py-2.5">
          <p className="text-caption text-ink-muted">
            {t('workspace.verification.validatedLabel')}
          </p>
          <p className="mt-1 text-h2 text-ink-primary">
            <CountUpNumber value={validatedCount} />
          </p>
        </div>

        <div className="rounded-sm border border-border bg-surface px-3 py-2.5">
          <p className="text-caption text-ink-muted">
            {t('workspace.verification.droppedLabel')}
          </p>
          <p className="mt-1 text-h2 text-ink-primary">
            <CountUpNumber value={droppedCount} />
          </p>
        </div>
      </div>
    </section>
  );
}
