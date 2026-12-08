import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/shared/Toast';
import { cn } from '@/lib/utils';

interface CopyButtonProps {
  value: string;
  label?: string;
  className?: string;
  size?: 'default' | 'sm' | 'lg' | 'icon';
}

export function CopyButton({ value, label, className, size = 'sm' }: CopyButtonProps) {
  const { t } = useTranslation();
  const { showToast } = useToast();
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      showToast({ title: t('common.copySuccess') });
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      showToast({ title: t('errors.unknownError'), variant: 'error' });
    }
  };

  return (
    <Button
      type="button"
      variant="secondary"
      size={size}
      onClick={() => void handleCopy()}
      aria-label={label ?? t('common.copy')}
      className={cn(className)}
    >
      {copied ? (
        <Check className="h-3.5 w-3.5 text-state-confirmed-fg" aria-hidden="true" />
      ) : (
        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
      )}
      {size !== 'icon' ? <span>{copied ? t('common.copied') : (label ?? t('common.copy'))}</span> : null}
    </Button>
  );
}
