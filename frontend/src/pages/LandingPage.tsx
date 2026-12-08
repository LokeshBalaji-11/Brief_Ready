import { ArrowRight, ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { PageTransition } from '@/components/shared/MotionShell';
import { StateBadge } from '@/components/shared/StateBadge';
import { Button } from '@/components/ui/button';

export function LandingPage() {
  const { t } = useTranslation();

  return (
    <PageTransition>
      <div className="relative overflow-hidden">
        {/* Subtle CSS-only ambient background */}
        <div
          aria-hidden="true"
          className="ambient-orb pointer-events-none absolute -top-24 right-[-10%] h-80 w-80 rounded-full bg-accent/10 blur-3xl"
        />

        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 sm:py-20 lg:grid-cols-12 lg:items-center lg:gap-12">
          <div className="space-y-6 lg:col-span-7">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1 text-caption font-medium text-ink-secondary shadow-soft">
              <ShieldCheck className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              <span>{t('landing.badge')}</span>
            </span>

            <h1 className="text-display text-ink-primary">{t('landing.headline')}</h1>

            <p className="max-w-xl text-body text-ink-secondary sm:text-h3 sm:font-normal">
              {t('landing.subheadline')}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Button asChild size="lg">
                <Link to="/workspace">
                  <span>{t('landing.ctaWorkspace')}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
              <Button asChild variant="secondary" size="lg">
                <Link to="/trust">{t('landing.ctaTrust')}</Link>
              </Button>
            </div>
          </div>

          <div className="lg:col-span-5">
            <aside
              aria-label={t('landing.illustrationLabel')}
              className="rounded-xl border border-border bg-surface p-5 shadow-card sm:p-6"
            >
              <div className="mb-4 flex items-center justify-between gap-2 border-b border-border pb-3">
                <span className="rounded-sm bg-subtle px-2 py-0.5 text-caption font-medium text-ink-secondary">
                  {t('landing.illustrationLabel')}
                </span>
                <span className="text-caption text-ink-muted">
                  {t('landing.illustrationTitle')}
                </span>
              </div>

              <div className="space-y-4">
                <div className="rounded-md border border-border bg-subtle/60 p-3.5">
                  <p className="mb-1 text-caption font-medium text-ink-muted">
                    {t('landing.illustrationInputLabel')}
                  </p>
                  <p className="text-body-sm text-ink-primary">
                    “{t('landing.illustrationInputSample')}”
                  </p>
                </div>

                <div className="space-y-2.5">
                  <p className="text-caption font-medium text-ink-muted">
                    {t('landing.illustrationOutputLabel')}
                  </p>
                  <div className="flex items-center justify-between gap-3 rounded-md border border-border bg-surface px-3.5 py-2.5">
                    <span className="text-body-sm text-ink-primary">
                      {t('landing.illustrationItem1')}
                    </span>
                    <StateBadge state="confirmed" />
                  </div>
                  <div className="flex items-center justify-between gap-3 rounded-md border border-border bg-surface px-3.5 py-2.5">
                    <span className="text-body-sm text-ink-primary">
                      {t('landing.illustrationItem2')}
                    </span>
                    <StateBadge state="unclear" />
                  </div>
                  <div className="flex items-center justify-between gap-3 rounded-md border border-border bg-surface px-3.5 py-2.5">
                    <span className="text-body-sm text-ink-primary">
                      {t('landing.illustrationItem3')}
                    </span>
                    <StateBadge state="missing" />
                  </div>
                </div>
              </div>
            </aside>
          </div>
        </div>
      </div>
    </PageTransition>
  );
}
