import { AlertCircle, CheckCircle2, HelpCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';

export type EvidenceState = 'confirmed' | 'unclear' | 'missing';

interface StateBadgeProps {
  state: EvidenceState;
  label?: string;
  className?: string;
}

const stateConfig: Record<
  EvidenceState,
  {
    icon: typeof CheckCircle2;
    classes: string;
    i18nKey: 'states.confirmed' | 'states.unclear' | 'states.missing';
  }
> = {
  confirmed: {
    icon: CheckCircle2,
    classes: 'border-state-confirmed-border bg-state-confirmed-bg text-state-confirmed-fg',
    i18nKey: 'states.confirmed',
  },
  unclear: {
    icon: HelpCircle,
    classes: 'border-state-unclear-border bg-state-unclear-bg text-state-unclear-fg',
    i18nKey: 'states.unclear',
  },
  missing: {
    icon: AlertCircle,
    classes: 'border-state-missing-border bg-state-missing-bg text-state-missing-fg',
    i18nKey: 'states.missing',
  },
};

export function StateBadge({ state, label, className }: StateBadgeProps) {
  const { t } = useTranslation();
  const config = stateConfig[state];
  const Icon = config.icon;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-caption font-medium',
        config.classes,
        className,
      )}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{label ?? t(config.i18nKey)}</span>
    </span>
  );
}
