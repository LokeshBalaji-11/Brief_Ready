import { FileCheck2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, NavLink } from 'react-router-dom';
import { LanguageSwitcher } from '@/components/shared/LanguageSwitcher';
import { ThemeToggle } from '@/components/shared/ThemeToggle';
import { cn } from '@/lib/utils';

export function TopBar() {
  const { t } = useTranslation();

  const navLinks = [
    { to: '/', label: t('nav.landing'), end: true },
    { to: '/workspace', label: t('nav.workspace'), end: false },
    { to: '/trust', label: t('nav.trust'), end: false },
    { to: '/privacy', label: t('nav.privacy'), end: false },
    { to: '/client-form', label: t('nav.clientForm'), end: false },
  ];

  return (
    <header className="sticky top-0 z-30 px-2 pt-2 sm:px-4 sm:pt-3">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-2 focus:z-50 focus:rounded-md focus:bg-accent focus:px-3 focus:py-2 focus:text-body-sm focus:font-medium focus:text-accent-fg"
      >
        {t('app.skipToContent')}
      </a>
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 rounded-2xl border border-white/[0.14] bg-[#0f0c18]/65 px-4 shadow-[0_12px_36px_-10px_rgba(0,0,0,0.6),inset_0_1px_1px_rgba(255,255,255,0.18)] backdrop-blur-xl transition-all duration-300 sm:rounded-full sm:px-5">
        <div className="flex items-center gap-6">
          <Link
            to="/"
            className="flex items-center gap-2 rounded-full text-ink-primary transition-opacity duration-200 hover:opacity-85"
          >
            <span className="neon-pink-glow flex h-8 w-8 items-center justify-center rounded-full bg-accent text-accent-fg">
              <FileCheck2 className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="text-body font-semibold tracking-tight">{t('app.name')}</span>
          </Link>

          <nav aria-label="Primary" className="hidden items-center gap-1 md:flex">
            {navLinks.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    'rounded-full px-3.5 py-1.5 text-body-sm font-medium transition-all duration-200',
                    isActive
                      ? 'bg-accent-soft text-accent dark:bg-white/[0.12] dark:text-white'
                      : 'text-ink-secondary hover:bg-subtle hover:text-ink-primary dark:hover:bg-white/[0.06]',
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="flex items-center gap-2">
          <LanguageSwitcher />
          <ThemeToggle />
        </div>
      </div>

      {/* Mobile navigation strip */}
      <nav
        aria-label="Mobile"
        className="glass-panel mx-auto mt-1.5 flex max-w-7xl items-center gap-1 overflow-x-auto rounded-xl px-3 py-1.5 md:hidden"
      >
        {navLinks.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              cn(
                'shrink-0 rounded-full px-2.5 py-1 text-caption font-medium transition-all duration-200',
                isActive
                  ? 'bg-accent-soft text-accent dark:bg-white/[0.12] dark:text-white'
                  : 'text-ink-secondary hover:bg-subtle hover:text-ink-primary',
              )
            }
          >
            {item.label}
          </NavLink>
        ))}
      </nav>
    </header>
  );
}
