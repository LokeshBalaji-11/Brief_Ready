import { useEffect, useState } from 'react';
import { FileCheck2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';

const INTRO_KEY = 'briefready.intro-seen.v2';

export function InitialLoader() {
  const { t } = useTranslation();
  const [visible, setVisible] = useState(() => {
    try {
      return !window.sessionStorage.getItem(INTRO_KEY);
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (!visible) return;
    try {
      window.sessionStorage.setItem(INTRO_KEY, '1');
    } catch {
      // The intro still works when browser storage is unavailable.
    }
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timer = window.setTimeout(() => setVisible(false), reducedMotion ? 420 : 5000);
    return () => window.clearTimeout(timer);
  }, [visible]);

  if (!visible) return null;

  return (
    <div className="evidence-loader" role="status" aria-label={t('loader.ariaLabel')}>
      <div className="evidence-loader__glow" aria-hidden="true" />
      <div className="evidence-loader__mark" aria-hidden="true">
        <svg viewBox="0 0 160 116" fill="none">
          <circle className="evidence-loader__orbit" cx="80" cy="58" r="43" />
          <path className="evidence-loader__connector" d="M43 39 68 52M117 39 92 52M80 16v25" />
          <g className="evidence-loader__fragment evidence-loader__fragment--one"><rect x="25" y="27" width="25" height="31" rx="6" /><path d="M31 37h13M31 43h9M31 49h7" /></g>
          <g className="evidence-loader__fragment evidence-loader__fragment--two"><rect x="110" y="27" width="25" height="31" rx="6" /><path d="M116 37h13M116 43h9M116 49h7" /></g>
          <g className="evidence-loader__fragment evidence-loader__fragment--three"><rect x="68" y="8" width="25" height="31" rx="6" /><path d="M74 18h13M74 24h9M74 30h7" /></g>
          <circle className="evidence-loader__core" cx="80" cy="62" r="20" />
          <circle className="evidence-loader__core-ring" cx="80" cy="62" r="27" />
        </svg>
        <span className="evidence-loader__logo"><FileCheck2 size={18} strokeWidth={2.2} /></span>
      </div>
      <p className="evidence-loader__name">{t('app.name')}</p>
      <p className="evidence-loader__caption">{t('loader.caption')}</p>
      <div className="evidence-loader__track" aria-hidden="true"><span /></div>
    </div>
  );
}
