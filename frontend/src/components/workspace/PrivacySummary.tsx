import { Cpu, ShieldCheck, Sparkles } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { PrivacyMode } from '@/lib/api';
import { cn } from '@/lib/utils';

export interface PrivacyPayload {
  mode: PrivacyMode;
  redactions: Record<string, number>;
  ai_used: boolean;
}

export function extractPrivacyPayload(raw: unknown): PrivacyPayload | null {
  if (!raw || typeof raw !== 'object') return null;
  const record = raw as Record<string, unknown>;
  const mode = record.mode;
  if (mode !== 'off' && mode !== 'redact' && mode !== 'no_ai') {
    return null;
  }
  const aiUsed = typeof record.ai_used === 'boolean' ? record.ai_used : mode !== 'no_ai';
  const redactions: Record<string, number> = {};
  if (record.redactions && typeof record.redactions === 'object') {
    for (const [key, val] of Object.entries(record.redactions as Record<string, unknown>)) {
      if (typeof val === 'number' && Number.isFinite(val)) {
        redactions[key] = val;
      }
    }
  }
  return { mode, redactions, ai_used: aiUsed };
}

interface PrivacySummaryProps {
  privacy: PrivacyPayload;
  className?: string;
}

export function PrivacySummary({ privacy, className }: PrivacySummaryProps) {
  const { t } = useTranslation();
  const redactionEntries = Object.entries(privacy.redactions);

  return (
    <div
      aria-label={t('workspace.privacy.summary.title')}
      className={cn(
        'rounded-md border border-border bg-subtle/60 p-3 text-caption',
        className,
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 font-medium text-ink-primary">
          <ShieldCheck className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
          <span>{t('workspace.privacy.summary.title')}</span>
        </div>

        <span
          className={cn(
            'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-medium',
            privacy.ai_used
              ? 'border-state-unclear-border bg-state-unclear-bg text-state-unclear-fg'
              : 'border-state-confirmed-border bg-state-confirmed-bg text-state-confirmed-fg',
          )}
        >
          {privacy.ai_used ? (
            <Sparkles className="h-3 w-3" aria-hidden="true" />
          ) : (
            <Cpu className="h-3 w-3" aria-hidden="true" />
          )}
          <span>
            {privacy.ai_used
              ? t('workspace.privacy.summary.aiUsedYes')
              : t('workspace.privacy.summary.aiUsedNo')}
          </span>
        </span>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-ink-secondary">
        <span>
          <strong className="font-medium text-ink-primary">
            {t('workspace.privacy.summary.modeLabel')}:
          </strong>{' '}
          {t(`workspace.privacy.modes.${privacy.mode}.label`)}
        </span>

        <div className="flex flex-wrap items-center gap-1.5">
          <strong className="font-medium text-ink-primary">
            {t('workspace.privacy.summary.redactionsLabel')}:
          </strong>
          {redactionEntries.length === 0 ? (
            <span>{t('workspace.privacy.summary.noRedactions')}</span>
          ) : (
            redactionEntries.map(([type, count]) => (
              <span
                key={type}
                className="inline-flex items-center rounded-sm border border-border bg-surface px-1.5 py-0.5 font-mono text-caption text-ink-primary"
              >
                {type}: {count}
              </span>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
