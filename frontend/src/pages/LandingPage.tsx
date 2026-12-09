import { ArrowRight, ShieldCheck, CheckCircle2, FileText, Scale, Gauge, AlertTriangle, MessageSquareReply, GitBranch, Layers, FileDiff, ClipboardList, Upload, Globe, Lock, Quote, Sparkles } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import * as m from 'motion/react-m';
import { PageTransition } from '@/components/shared/MotionShell';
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
      <div className="relative overflow-hidden bg-canvas">
        {/* Midnight canvas with a restrained blue ambient glow */}
        <div
          aria-hidden="true"
          className="ambient-orb pointer-events-none absolute -top-28 right-[-8%] h-[420px] w-[420px] rounded-full bg-sky-500/15 blur-[110px]"
        />
        <div
          aria-hidden="true"
          className="ambient-orb-slow pointer-events-none absolute top-28 -left-24 h-80 w-80 rounded-full bg-indigo-500/12 blur-[100px]"
        />

        {/* Product-first hero */}
        <section className="hero-stage relative mx-auto max-w-7xl px-4 pb-14 pt-10 sm:px-6 sm:pb-20 sm:pt-16 lg:pt-20">
          <div className="grid gap-12 lg:grid-cols-12 lg:items-center lg:gap-10">
            <div className="relative z-10 space-y-6 lg:col-span-6">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1 text-caption font-medium text-ink-secondary shadow-soft">
                <ShieldCheck className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                <span>{t('landing.badge')}</span>
              </span>

              <h1 className="text-display text-ink-primary">{t('landing.headline')}</h1>

              <p className="max-w-xl text-body text-ink-secondary sm:text-h3 sm:font-normal">
                {t('landing.subheadline')}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Button
                  asChild
                  size="lg"
                  className="neon-accent-glow rounded-full px-7 transition-all duration-300 hover:scale-[1.02]"
                >
                  <Link to="/workspace">
                    <span>{t('landing.ctaWorkspace')}</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </Button>
                <Button
                  asChild
                  variant="secondary"
                  size="lg"
                  className="rounded-full px-6 transition-all duration-300 dark:border-white/[0.16] dark:bg-white/[0.06] dark:hover:bg-white/[0.1]"
                >
                  <Link to="/trust">{t('landing.ctaTrust')}</Link>
                </Button>
              </div>
            </div>

            <div className="relative lg:col-span-6">
              <div className="hero-product-preview glass-panel rounded-[26px] p-3 sm:p-4">
                <div className="flex items-center justify-between gap-4 border-b border-white/[0.08] px-2 pb-3">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-accent-soft text-accent"><FileText className="h-4 w-4" /></span>
                    <div><p className="text-caption font-semibold text-ink-primary">{t('app.name')} <span className="text-ink-muted">/ {t('landing.preview.workspace')}</span></p><p className="font-mono text-[10px] text-ink-muted">{t('landing.preview.sample')}</p></div>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300/20 bg-emerald-400/[0.08] px-2.5 py-1 text-[10px] font-medium text-emerald-200"><span className="h-1.5 w-1.5 rounded-full bg-emerald-300" />{t('landing.preview.sourceChecked')}</span>
                </div>
                <div className="grid gap-3 p-2 pt-4 sm:grid-cols-2">
                  <div className="hero-source-card rounded-2xl border border-white/[0.08] p-4 sm:row-span-2">
                    <div className="mb-3 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-muted"><Quote className="h-3.5 w-3.5 text-accent" />{t('landing.preview.clientMessage')}</div>
                    <p className="text-body-sm leading-relaxed text-ink-secondary">“{t('landing.illustrationInputSample')}”</p>
                    <div className="mt-5 flex items-center gap-2 border-t border-white/[0.07] pt-3 text-[10px] font-mono text-ink-muted"><span className="h-1.5 w-1.5 rounded-full bg-sky-300" />{t('landing.preview.sourceSpan')}</div>
                  </div>
                  <div className="hero-result-card rounded-2xl border border-sky-300/20 p-4">
                    <div className="mb-3 flex items-center justify-between gap-2"><span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-muted">{t('landing.preview.extracted')}</span><CheckCircle2 className="h-4 w-4 text-emerald-300" /></div>
                    <p className="text-body-sm font-semibold text-ink-primary">{t('landing.illustrationItem1')}</p>
                    <p className="mt-2 border-l-2 border-sky-300/60 pl-2 text-[11px] text-sky-100/80">“{t('landing.illustrationItem1Quote')}”</p>
                  </div>
                  <div className="rounded-2xl border border-amber-300/15 bg-amber-300/[0.025] p-4">
                    <div className="mb-3 flex items-center justify-between gap-2"><span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-muted">{t('landing.preview.clarify')}</span><Sparkles className="h-4 w-4 text-amber-200" /></div>
                    <p className="text-body-sm font-semibold text-ink-primary">{t('landing.illustrationItem2')}</p>
                    <p className="mt-2 text-[11px] text-ink-muted">{t('landing.preview.questionNeeded')}</p>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-3 border-t border-white/[0.08] px-2 pt-3 text-[10px] text-ink-muted"><span>{t('landing.preview.illustrationNotice')}</span><span className="font-mono text-accent">01 — 03</span></div>
              </div>
              <div className="hero-floating-note glass-panel absolute -bottom-7 -left-6 hidden items-center gap-3 rounded-2xl px-4 py-3 sm:flex">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-400/10 text-sky-200"><ShieldCheck className="h-4 w-4" /></span>
                <span><span className="block text-caption font-semibold text-ink-primary">{t('landing.preview.everyQuote')}</span><span className="block text-[10px] text-ink-muted">{t('landing.preview.verifiedAgainstSource')}</span></span>
              </div>
            </div>
          </div>

          <div className="mt-10 flex items-center justify-center gap-2 border-t border-border/80 pt-5 text-center text-caption font-medium text-ink-secondary sm:mt-14">
            <ShieldCheck className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
            <span>{t('landing.trustRow')}</span>
          </div>
        </section>

        {/* How It Works Section (3 Scroll-Reveal Steps) */}
        <section className="scroll-mt-24 border-t border-border bg-subtle/30 py-16 sm:py-24">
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
                    transition={{ duration: 0.28, delay: idx * 0.055 }}
                    className="glass-panel relative rounded-2xl p-6 shadow-card space-y-4 transition-transform duration-300 hover:-translate-y-0.5"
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

        {/* Every capability, revealed as the reader scrolls */}
        <section className="scroll-mt-24 border-t border-white/[0.06] py-16 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mx-auto max-w-2xl text-center space-y-3 mb-12 sm:mb-16">
              <h2 className="text-h2 font-bold text-ink-primary sm:text-h1">
                {t('landing.features.title')}
              </h2>
              <p className="text-body text-ink-secondary">
                {t('landing.features.subtitle')}
              </p>
            </div>

            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {featuresList.map((feature, idx) => {
                const Icon = feature.icon;
                const cardClass =
                  'glass-panel group relative overflow-hidden rounded-2xl p-5 shadow-card transition-all duration-300 hover:-translate-y-1 hover:border-sky-300/30 hover:shadow-[0_16px_40px_-20px_rgba(14,165,233,0.4)] sm:p-6 space-y-3';
                const inner = (
                  <>
                    <div className="flex items-center justify-between">
                      <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.035] text-accent transition-colors group-hover:border-sky-300/30 group-hover:bg-sky-500/10">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </div>
                      <span className="font-mono text-[11px] tracking-[0.16em] text-ink-muted">{String(idx + 1).padStart(2, '0')} <span className="text-accent/80">/ 12</span></span>
                    </div>
                    <h3 className="text-body font-semibold text-ink-primary">{feature.title}</h3>
                    <p className="text-body-sm text-ink-secondary leading-relaxed">{feature.desc}</p>
                  </>
                );
                return (
                  <m.div
                    key={idx}
                    initial={{ opacity: 0, y: 15 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, margin: '-65px' }}
                    transition={{ duration: 0.3, delay: (idx % 2) * 0.06 }}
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
        <section className="scroll-mt-24 border-t border-border bg-subtle/30 py-16 sm:py-20">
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

        <section className="scroll-mt-24 border-t border-white/[0.06] bg-black/20 py-16 sm:py-24">
          <div className="mx-auto max-w-4xl px-4 sm:px-6">
            <div className="mb-10 text-center sm:mb-14">
              <span className="mb-3 inline-flex rounded-full border border-sky-300/20 bg-sky-500/[0.08] px-3 py-1 font-mono text-[10px] uppercase tracking-[0.18em] text-sky-200">{t('landing.faq.eyebrow')}</span>
              <h2 className="text-h2 font-bold text-ink-primary sm:text-h1">{t('landing.faq.title')}</h2>
              <p className="mt-3 text-body text-ink-secondary">{t('landing.faq.subtitle')}</p>
            </div>
            <div className="space-y-3">
              {[0, 1, 2, 3, 4, 5].map((index) => (
                <details key={index} className="faq-card glass-panel group rounded-2xl p-5 sm:p-6">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-5 text-body font-semibold text-ink-primary">
                    <span>{t(`landing.faq.items.${index}.question`)}</span>
                    <span className="faq-toggle shrink-0 text-accent" aria-hidden="true">+</span>
                  </summary>
                  <p className="max-w-3xl pt-4 pr-8 text-body-sm leading-relaxed text-ink-secondary">{t(`landing.faq.items.${index}.answer`)}</p>
                </details>
              ))}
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
