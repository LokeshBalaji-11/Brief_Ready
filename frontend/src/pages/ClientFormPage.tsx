import { useTranslation } from 'react-i18next';
import { PageTransition } from '@/components/shared/MotionShell';
import { NotBuiltYet } from '@/components/shared/NotBuiltYet';
import { SectionCard } from '@/components/shared/SectionCard';

export function ClientFormPage() {
  const { t } = useTranslation();

  return (
    <PageTransition>
      <div className="mx-auto max-w-3xl space-y-6 px-4 py-8 sm:px-6 sm:py-12">
        <header className="space-y-2">
          <h1 className="text-h1 text-ink-primary">{t('routes.clientForm.title')}</h1>
          <p className="text-body text-ink-secondary">{t('routes.clientForm.subtitle')}</p>
        </header>

        <SectionCard subtitle={t('routes.clientForm.description')}>
          <NotBuiltYet tabName={t('routes.clientForm.title')} />
        </SectionCard>
      </div>
    </PageTransition>
  );
}
