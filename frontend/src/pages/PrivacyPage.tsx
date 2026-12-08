import { useState } from 'react';
import { Trash2 } from 'lucide-react';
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
      <div className="mx-auto max-w-3xl space-y-6 px-4 py-8 sm:px-6 sm:py-12">
        <header className="space-y-2">
          <h1 className="text-h1 text-ink-primary">{t('routes.privacy.title')}</h1>
          <p className="text-body text-ink-secondary">{t('routes.privacy.subtitle')}</p>
        </header>

        <SectionCard
          title={t('routes.privacy.localStorageTitle')}
          subtitle={t('routes.privacy.description')}
        >
          <div className="space-y-4">
            <p className="text-body-sm text-ink-secondary">
              {t('routes.privacy.localStorageBody')}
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
