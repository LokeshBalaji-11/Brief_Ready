import { Cpu, ShieldAlert, ShieldCheck } from 'lucide-react';
import { AnimatePresence } from 'motion/react';
import * as m from 'motion/react-m';
import { useTranslation } from 'react-i18next';
import type { PrivacyMode } from '@/lib/api';
import { cn } from '@/lib/utils';

interface PrivacyModeControlProps {
  value: PrivacyMode;
  onChange: (mode: PrivacyMode) => void;
  disabled?: boolean;
  className?: string;
}

const OPTIONS: {
  id: PrivacyMode;
  icon: typeof ShieldAlert;
  labelKey: `workspace.privacy.modes.${PrivacyMode}.label`;
  descKey: `workspace.privacy.modes.${PrivacyMode}.description`;
}[] = [
  {
    id: 'off',
    icon: ShieldAlert,
    labelKey: 'workspace.privacy.modes.off.label',
    descKey: 'workspace.privacy.modes.off.description',
  },
  {
    id: 'redact',
    icon: ShieldCheck,
    labelKey: 'workspace.privacy.modes.redact.label',
    descKey: 'workspace.privacy.modes.redact.description',
  },
  {
    id: 'no_ai',
    icon: Cpu,
    labelKey: 'workspace.privacy.modes.no_ai.label',
    descKey: 'workspace.privacy.modes.no_ai.description',
  },
];

export function PrivacyModeControl({
  value,
  onChange,
  disabled = false,
  className,
}: PrivacyModeControlProps) {
  const { t } = useTranslation();
  const activeOption = OPTIONS.find((opt) => opt.id === value) ?? OPTIONS[0];

  return (
    <div className={cn('space-y-2', className)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span
          id="privacy-mode-label"
          className="text-caption font-semibold uppercase tracking-wider text-ink-muted"
        >
          {t('workspace.privacy.label')}
        </span>
      </div>

      <div
        role="radiogroup"
        aria-labelledby="privacy-mode-label"
        className="grid grid-cols-1 gap-1 rounded-md border border-border bg-subtle p-1 sm:grid-cols-3"
      >
        {OPTIONS.map((option) => {
          const Icon = option.icon;
          const isSelected = value === option.id;
          return (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={isSelected}
              disabled={disabled}
              onClick={() => onChange(option.id)}
              className={cn(
                'relative flex items-center justify-center gap-1.5 rounded-sm px-2.5 py-2 text-caption font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50',
                isSelected ? 'text-ink-primary' : 'text-ink-secondary hover:text-ink-primary',
              )}
            >
              {isSelected ? (
                <m.span
                  layoutId="privacy-mode-indicator"
                  transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                  className="absolute inset-0 rounded-sm border border-border bg-surface shadow-soft"
                />
              ) : null}
              <Icon className="relative z-10 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="relative z-10 text-center leading-tight">
                {t(option.labelKey)}
              </span>
            </button>
          );
        })}
      </div>

      <AnimatePresence mode="wait">
        <m.p
          key={activeOption.id}
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          className="text-caption text-ink-secondary"
        >
          {t(activeOption.descKey)}
        </m.p>
      </AnimatePresence>
    </div>
  );
}
