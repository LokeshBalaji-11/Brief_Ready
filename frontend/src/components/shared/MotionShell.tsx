import { useEffect, useState, type ReactNode } from 'react';
import { LazyMotion, MotionConfig } from 'motion/react';
import * as m from 'motion/react-m';

const loadFeatures = () => import('motion/react').then((mod) => mod.domAnimation);

let hasCompletedInitialPaint = false;

export function MotionShell({ children }: { children: ReactNode }) {
  return (
    <LazyMotion features={loadFeatures} strict>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </LazyMotion>
  );
}

export function PageTransition({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const [animateOnMount] = useState(() => hasCompletedInitialPaint);

  useEffect(() => {
    hasCompletedInitialPaint = true;
  }, []);

  return (
    <m.div
      initial={animateOnMount ? { opacity: 0, y: 8 } : false}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
      className={className}
    >
      {children}
    </m.div>
  );
}
