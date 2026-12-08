import { useState } from 'react';
import { Cpu, HardDrive, ServerOff, ShieldAlert, ShieldCheck, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { PageTransition } from '@/components/shared/MotionShell';
import { SectionCard } from '@/components/shared/SectionCard';
import { useToast } from '@/components/shared/Toast';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { useAnalysisStore } from '@/store/analysisStore';
import { useTheme } from '@/store/themeStore';

export function PrivacyPage() {
  const { t, i18n } = useTranslation();
  const { showToast } = useToast();
  const { resetAnalysis } = useAnalysisStore();
  const { setTheme } = useTheme();
  const [open, setOpen] = useState(false);

  const handleClearAll = () => {
    try {
      window.localStorage.clear();
    } catch {
      // Ignore localStorage access errors
    }
    resetAnalysis();
    setTheme('light');
    void i18n.changeLanguage('en');
    setOpen(false);
    showToast({ title: t('common.clearDataSuccess') });
  };

  return (
    <PageTransition>
      <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6 sm:py-12">
        <header className="space-y-2">
          <h1 className="text-h1 text-ink-primary">{t('routes.privacy.title')}</h1>
          <p className="text-body text-ink-secondary">{t('routes.privacy.subtitle')}</p>
        </header>

        {/* What is stored where */}
        <SectionCard
          title={t('routes.privacy.storageTitle')}
          subtitle={t('routes.privacy.description')}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-md border border-border bg-subtle/50 p-4">
              <div className="flex items-center gap-2 font-semibold text-ink-primary">
                <ServerOff className="h-4 w-4 text-accent" aria-hidden="true" />
                <h3 className="text-body-sm">{t('routes.privacy.storageServerLabel')}</h3>
              </div>
              <p className="mt-1.5 text-body-sm text-ink-secondary">
                {t('routes.privacy.storageServerBody')}
              </p>
            </div>

            <div className="rounded-md border border-border bg-subtle/50 p-4">
              <div className="flex items-center gap-2 font-semibold text-ink-primary">
                <HardDrive className="h-4 w-4 text-accent" aria-hidden="true" />
                <h3 className="text-body-sm">{t('routes.privacy.storageBrowserLabel')}</h3>
              </div>
              <p className="mt-1.5 text-body-sm text-ink-secondary">
                {t('routes.privacy.storageBrowserBody')}
              </p>
            </div>
          </div>
        </SectionCard>

        {/* Privacy modes */}
        <SectionCard title={t('routes.privacy.modesTitle')}>
          <div className="grid gap-3 md:grid-cols-3">
            <div className="rounded-md border border-border bg-canvas/60 p-4">
              <div className="flex items-center gap-2 font-semibold text-ink-primary">
                <ShieldAlert className="h-4 w-4 text-ink-secondary" aria-hidden="true" />
                <h3 className="text-body-sm">{t('workspace.privacy.modes.off.label')}</h3>
              </div>
              <p className="mt-1.5 text-caption text-ink-secondary">
                {t('workspace.privacy.modes.off.description')}
              </p>
            </div>

            <div className="rounded-md border border-border bg-canvas/60 p-4">
              <div className="flex items-center gap-2 font-semibold text-ink-primary">
                <ShieldCheck className="h-4 w-4 text-accent" aria-hidden="true" />
                <h3 className="text-body-sm">{t('workspace.privacy.modes.redact.label')}</h3>
              </div>
              <p className="mt-1.5 text-caption text-ink-secondary">
                {t('workspace.privacy.modes.redact.description')}
              </p>
            </div>

            <div className="rounded-md border border-border bg-canvas/60 p-4">
              <div className="flex items-center gap-2 font-semibold text-ink-primary">
                <Cpu className="h-4 w-4 text-state-confirmed-fg" aria-hidden="true" />
                <h3 className="text-body-sm">{t('workspace.privacy.modes.no_ai.label')}</h3>
              </div>
              <p className="mt-1.5 text-caption text-ink-secondary">
                {t('workspace.privacy.modes.no_ai.description')}
              </p>
            </div>
          </div>
        </SectionCard>

        {/* Masking limits */}
        <SectionCard title={t('routes.privacy.maskingLimitsTitle')}>
          <p className="text-body-sm text-ink-secondary">
            {t('routes.privacy.maskingLimitsBody')}
          </p>
        </SectionCard>

        {/* How to clear local data */}
        <SectionCard title={t('routes.privacy.howToClearTitle')}>
          <div className="space-y-4">
            <p className="text-body-sm text-ink-secondary">
              {t('routes.privacy.howToClearBody')}
            </p>

            <Dialog open={open} onOpenChange={setOpen}>
              <DialogTrigger asChild>
                <Button type="button" variant="destructive">
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  <span>{t('common.clearData')}</span>
                </Button>
              </DialogTrigger>
              <DialogContent closeLabel={t('common.close')}>
                <DialogHeader>
                  <DialogTitle>{t('common.clearDataConfirmTitle')}</DialogTitle>
                  <DialogDescription>{t('common.clearDataConfirmBody')}</DialogDescription>
                </DialogHeader>
                <DialogFooter>
                  <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
                    {t('common.cancel')}
                  </Button>
                  <Button type="button" variant="destructive" onClick={handleClearAll}>
                    {t('common.confirm')}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        </SectionCard>
      </div>
    </PageTransition>
  );
}
