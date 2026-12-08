import { ArrowRight, ShieldCheck, CheckCircle2, FileText, Scale, Gauge, AlertTriangle, MessageSquareReply, GitBranch, Layers, FileDiff, ClipboardList, Upload, Globe, Lock } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import * as m from 'motion/react-m';
import { PageTransition } from '@/components/shared/MotionShell';
import { StateBadge } from '@/components/shared/StateBadge';
import { Button } from '@/components/ui/button';

export function LandingPage() {
  const { t } = useTranslation();

  const howItWorksSteps = [
    {
      title: t('landing.howItWorks.step1Title'),
      desc: t('landing.howItWorks.step1Desc'),
      icon: Upload,
    },
    {
      title: t('landing.howItWorks.step2Title'),
      desc: t('landing.howItWorks.step2Desc'),
      icon: SearchIcon,
    },
    {
      title: t('landing.howItWorks.step3Title'),
      desc: t('landing.howItWorks.step3Desc'),
      icon: CheckCircle2,
    },
  ];

  const featuresList = [
    { title: t('landing.features.item1Title'), desc: t('landing.features.item1Desc'), icon: FileText },
    { title: t('landing.features.item2Title'), desc: t('landing.features.item2Desc'), icon: Scale },
    { title: t('landing.features.item3Title'), desc: t('landing.features.item3Desc'), icon: Gauge },
    { title: t('landing.features.item4Title'), desc: t('landing.features.item4Desc'), icon: AlertTriangle },
    { title: t('landing.features.item5Title'), desc: t('landing.features.item5Desc'), icon: MessageSquareReply },
    { title: t('landing.features.item6Title'), desc: t('landing.features.item6Desc'), icon: GitBranch },
    { title: t('landing.features.item7Title'), desc: t('landing.features.item7Desc'), icon: Layers },
    { title: t('landing.features.item8Title'), desc: t('landing.features.item8Desc'), icon: FileDiff },
    { title: t('landing.features.item9Title'), desc: t('landing.features.item9Desc'), icon: ClipboardList },
    { title: t('landing.features.item10Title'), desc: t('landing.features.item10Desc'), icon: Upload },
    { title: t('landing.features.item11Title'), desc: t('landing.features.item11Desc'), icon: Globe },
    { title: t('landing.features.item12Title'), desc: t('landing.features.item12Desc'), icon: Lock },
  ];

  return (
    <PageTransition>
      <div className="relative overflow-hidden">
        {/* Subtle CSS-only ambient background */}
        <div
          aria-hidden="true"
          className="ambient-orb pointer-events-none absolute -top-24 right-[-10%] h-80 w-80 rounded-full bg-accent/10 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="ambient-orb-slow pointer-events-none absolute top-36 -left-24 h-72 w-72 rounded-full bg-accent/10 blur-3xl"
        />

        {/* Existing Landing Hero */}
        <div className="mx-auto max-w-6xl px-4 pt-10 pb-8 sm:px-6 sm:pt-16 sm:pb-12">
          <div className="grid gap-10 lg:grid-cols-12 lg:items-center lg:gap-12">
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
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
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
                    <div className="space-y-1 rounded-md border border-border bg-surface px-3.5 py-2.5">
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-body-sm font-medium text-ink-primary">
                          {t('landing.illustrationItem1')}
                        </span>
                        <StateBadge state="confirmed" />
                      </div>
                      <p className="text-caption text-ink-muted">
                        “{t('landing.illustrationItem1Quote')}”
                      </p>
                    </div>
                    <div className="space-y-1 rounded-md border border-border bg-surface px-3.5 py-2.5">
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-body-sm font-medium text-ink-primary">
                          {t('landing.illustrationItem2')}
                        </span>
                        <StateBadge state="unclear" />
                      </div>
                      <p className="text-caption text-ink-muted">
                        “{t('landing.illustrationItem2Quote')}”
                      </p>
                    </div>
                    <div className="space-y-1 rounded-md border border-border bg-surface px-3.5 py-2.5">
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-body-sm font-medium text-ink-primary">
                          {t('landing.illustrationItem3')}
                        </span>
                        <StateBadge state="missing" />
                      </div>
                      <p className="text-caption text-ink-muted">
                        {t('landing.illustrationItem3Quote')}
                      </p>
                    </div>
                  </div>
                </div>
              </aside>
            </div>
          </div>

          <div className="mt-10 flex items-center justify-center gap-2 border-t border-border/80 pt-5 text-center text-caption font-medium text-ink-secondary sm:mt-14">
            <ShieldCheck className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
            <span>{t('landing.trustRow')}</span>
          </div>
        </div>

        {/* How It Works Section (3 Scroll-Reveal Steps) */}
        <section className="border-t border-border bg-subtle/30 py-16 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mx-auto max-w-2xl text-center space-y-3 mb-12 sm:mb-16">
              <h2 className="text-h2 font-bold text-ink-primary sm:text-h1">
                {t('landing.howItWorks.title')}
              </h2>
              <p className="text-body text-ink-secondary">
                {t('landing.howItWorks.subtitle')}
              </p>
            </div>

            <div className="grid gap-8 md:grid-cols-3">
              {howItWorksSteps.map((step, idx) => {
                const Icon = step.icon;
                return (
                  <m.div
                    key={idx}
                    initial={{ opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, margin: '-50px' }}
                    transition={{ duration: 0.32, delay: idx * 0.08 }}
                    className="relative rounded-xl border border-border bg-surface p-6 shadow-card space-y-4"
                  >
                    <div className="inline-flex h-12 w-12 items-center justify-center rounded-lg bg-accent-soft text-accent">
                      <Icon className="h-6 w-6" aria-hidden="true" />
                    </div>
                    <h3 className="text-h3 font-semibold text-ink-primary">{step.title}</h3>
                    <p className="text-body-sm text-ink-secondary leading-relaxed">{step.desc}</p>
                  </m.div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Features Grid */}
        <section className="py-16 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mx-auto max-w-2xl text-center space-y-3 mb-12 sm:mb-16">
              <h2 className="text-h2 font-bold text-ink-primary sm:text-h1">
                {t('landing.features.title')}
              </h2>
              <p className="text-body text-ink-secondary">
                {t('landing.features.subtitle')}
              </p>
            </div>

            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {featuresList.map((feature, idx) => {
                const Icon = feature.icon;
                const animateCard = idx < 8;
                const cardClass =
                  'rounded-xl border border-border bg-surface p-6 shadow-card hover:border-accent/40 transition-colors space-y-3';
                const inner = (
                  <>
                    <div className="inline-flex h-10 w-10 items-center justify-center rounded-md bg-subtle text-accent">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <h3 className="text-body font-semibold text-ink-primary">{feature.title}</h3>
                    <p className="text-body-sm text-ink-secondary leading-relaxed">{feature.desc}</p>
                  </>
                );
                if (!animateCard) {
                  return (
                    <div key={idx} className={cardClass}>
                      {inner}
                    </div>
                  );
                }
                return (
                  <m.div
                    key={idx}
                    initial={{ opacity: 0, y: 15 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, margin: '-30px' }}
                    transition={{ duration: 0.28, delay: (idx % 3) * 0.08 }}
                    className={cardClass}
                  >
                    {inner}
                  </m.div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Honest By Design Section */}
        <section className="border-t border-border bg-subtle/30 py-16 sm:py-20">
          <div className="mx-auto max-w-4xl px-4 text-center sm:px-6 space-y-6">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3.5 py-1 text-caption font-medium text-accent shadow-soft">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <span>{t('landing.badge')}</span>
            </span>
            <h2 className="text-h2 text-ink-primary sm:text-display text-3xl font-bold">
              {t('landing.honest.title')}
            </h2>
            <p className="mx-auto max-w-2xl text-body text-ink-secondary sm:text-h3 sm:font-normal leading-relaxed">
              {t('landing.honest.desc')}
            </p>
            <div className="pt-2">
              <Button asChild size="lg" variant="secondary">
                <Link to="/trust">
                  <span>{t('landing.honest.cta')}</span>
                  <ArrowRight className="h-4 w-4 ml-1" aria-hidden="true" />
                </Link>
              </Button>
            </div>
          </div>
        </section>

        {/* Footer with AI disclosure link */}
        <footer className="border-t border-border bg-surface py-8">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-body-sm text-ink-muted">
            <p>{t('landing.footer.copyright')}</p>
            <div className="flex items-center gap-6">
              <Link to="/privacy" className="hover:text-ink-primary transition-colors">
                {t('landing.footer.aiNotice')}
              </Link>
              <Link to="/trust" className="hover:text-ink-primary transition-colors">
                {t('nav.trust')}
              </Link>
              <Link to="/workspace" className="hover:text-ink-primary transition-colors">
                {t('nav.workspace')}
              </Link>
            </div>
          </div>
        </footer>
      </div>
    </PageTransition>
  );
}

function SearchIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <circle cx="11" cy="11" r="8" />
      <path d="m21 21-4.3-4.3" />
    </svg>
  );
}
