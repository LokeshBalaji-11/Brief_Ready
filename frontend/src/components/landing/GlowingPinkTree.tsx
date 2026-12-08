import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

interface TreeNode {
  id: string;
  x: number;
  y: number;
  r: number;
  labelKey: string;
  state: 'confirmed' | 'unclear' | 'missing';
}

const TREE_NODES: TreeNode[] = [
  { id: 'n1', x: 138, y: 128, r: 7, labelKey: 'landing.illustrationItem1', state: 'confirmed' },
  { id: 'n2', x: 312, y: 112, r: 7, labelKey: 'landing.illustrationItem2', state: 'unclear' },
  { id: 'n3', x: 226, y: 78, r: 8, labelKey: 'states.confirmed', state: 'confirmed' },
  { id: 'n4', x: 98, y: 186, r: 6, labelKey: 'landing.illustrationItem3', state: 'missing' },
  { id: 'n5', x: 344, y: 176, r: 6, labelKey: 'landing.illustrationInputLabel', state: 'confirmed' },
];

const BRANCH_PATHS = [
  // Trunk & main root-to-crown conduits
  'M220 392 C220 330, 218 280, 220 220 C221 170, 224 125, 226 78',
  // Left primary branch
  'M220 265 C195 230, 165 182, 138 128',
  // Left lower branch
  'M202 288 C165 256, 132 222, 98 186',
  // Right primary branch
  'M220 250 C252 208, 282 162, 312 112',
  // Right lower branch
  'M235 282 C275 248, 312 214, 344 176',
  // Secondary canopy twigs
  'M176 196 C158 158, 168 124, 186 96',
  'M268 184 C284 148, 272 114, 256 88',
  'M148 228 C124 214, 114 174, 122 146',
  'M292 224 C318 206, 336 172, 326 142',
  // Root filaments
  'M220 392 C198 408, 168 416, 134 420',
  'M220 392 C244 408, 274 416, 308 420',
];

export function GlowingPinkTree() {
  const { t } = useTranslation();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [parallax, setParallax] = useState({ x: 0, y: 0 });
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>('n3');

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const width = 440;
    const height = 440;
    canvas.width = width;
    canvas.height = height;

    const particles = Array.from({ length: 34 }, (_, idx) => ({
      x: 70 + ((idx * 37) % 300),
      y: 65 + ((idx * 53) % 300),
      radius: 1.2 + (idx % 3) * 0.9,
      vy: 0.18 + (idx % 4) * 0.08,
      vx: ((idx % 2 === 0 ? 1 : -1) * (0.06 + (idx % 3) * 0.04)),
      alpha: 0.35 + (idx % 5) * 0.12,
      hue: idx % 3 === 0 ? '244, 114, 182' : idx % 3 === 1 ? '232, 121, 249' : '251, 113, 133',
    }));

    const drawFrame = () => {
      ctx.clearRect(0, 0, width, height);
      for (const p of particles) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${p.hue}, ${p.alpha})`;
        ctx.shadowColor = `rgba(${p.hue}, 0.85)`;
        ctx.shadowBlur = 10;
        ctx.fill();
      }
    };

    if (prefersReduced) {
      drawFrame();
      return;
    }

    let rafId = 0;
    const tick = () => {
      for (const p of particles) {
        p.y -= p.vy;
        p.x += p.vx;
        if (p.y < 48) {
          p.y = 330;
          p.x = 120 + Math.random() * 200;
        }
        if (p.x < 40 || p.x > 400) {
          p.vx *= -1;
        }
      }
      drawFrame();
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setParallax({ x: nx * 14, y: ny * 10 });
  };

  const handleMouseLeave = () => {
    setParallax({ x: 0, y: 0 });
  };

  const activeNode = TREE_NODES.find((n) => n.id === hoveredNodeId) ?? TREE_NODES[2];

  return (
    <div
      ref={containerRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      aria-label={t('landing.illustrationLabel')}
      className="relative mx-auto flex aspect-square w-full max-w-[460px] items-center justify-center overflow-hidden rounded-3xl border border-white/[0.14] bg-[#0b0611]/80 shadow-[0_24px_70px_-12px_rgba(236,72,153,0.35),inset_0_1px_1px_rgba(255,255,255,0.2)] backdrop-blur-2xl"
    >
      {/* Ambient pink/magenta canopy glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_38%,rgba(236,72,153,0.28),transparent_62%),radial-gradient(circle_at_50%_88%,rgba(217,70,239,0.2),transparent_48%)]"
      />

      {/* Floating canvas light particles */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full"
      />

      {/* Interactive animated SVG neural/data tree */}
      <svg
        viewBox="0 0 440 440"
        className="tree-canopy-sway relative z-10 h-full w-full transition-transform duration-300 ease-out"
        style={{
          transform: `translate3d(${parallax.x}px, ${parallax.y}px, 0)`,
        }}
      >
        <defs>
          <filter id="pink-tree-glow" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="4" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <linearGradient id="trunk-grad" x1="0%" y1="100%" x2="0%" y2="0%">
            <stop offset="0%" stopColor="#db2777" />
            <stop offset="55%" stopColor="#f472b6" />
            <stop offset="100%" stopColor="#fbcfe8" />
          </linearGradient>
        </defs>

        {/* Base tree skeleton */}
        <g fill="none" stroke="url(#trunk-grad)" strokeLinecap="round" filter="url(#pink-tree-glow)">
          {BRANCH_PATHS.map((d, idx) => (
            <path
              key={`base-${idx}`}
              d={d}
              strokeWidth={idx === 0 ? 4.5 : idx <= 4 ? 2.8 : 1.7}
              strokeOpacity={idx === 0 ? 0.9 : 0.72}
            />
          ))}
        </g>

        {/* Animated energy pulses flowing up trunk & branches */}
        <g fill="none" stroke="#fdf2f8" strokeLinecap="round" filter="url(#pink-tree-glow)">
          {BRANCH_PATHS.slice(0, 7).map((d, idx) => (
            <path
              key={`pulse-${idx}`}
              d={d}
              strokeWidth={idx === 0 ? 2.6 : 1.8}
              className="tree-energy-flow"
              style={{ animationDelay: `${idx * 0.35}s` }}
            />
          ))}
        </g>

        {/* Interactive verified brief nodes */}
        {TREE_NODES.map((node) => {
          const isHovered = hoveredNodeId === node.id;
          const ringColor =
            node.state === 'confirmed'
              ? '#f472b6'
              : node.state === 'unclear'
                ? '#fbbf24'
                : '#fb7185';
          return (
            <g
              key={node.id}
              className="cursor-pointer"
              onMouseEnter={() => setHoveredNodeId(node.id)}
              onFocus={() => setHoveredNodeId(node.id)}
              tabIndex={0}
              role="button"
              aria-label={t(node.labelKey)}
            >
              <circle
                cx={node.x}
                cy={node.y}
                r={isHovered ? node.r + 10 : node.r + 5}
                fill={ringColor}
                fillOpacity={isHovered ? 0.32 : 0.16}
                className="transition-all duration-300"
              />
              <circle
                cx={node.x}
                cy={node.y}
                r={isHovered ? node.r + 2 : node.r}
                fill="#fdf2f8"
                stroke={ringColor}
                strokeWidth="2.5"
                filter="url(#pink-tree-glow)"
                className="transition-all duration-300"
              />
            </g>
          );
        })}
      </svg>

      {/* Subtle floating Liquid Glass node readout pill */}
      <div className="pointer-events-none absolute inset-x-4 bottom-4 z-20 flex items-center justify-between gap-2 rounded-2xl border border-white/[0.16] bg-white/[0.08] px-3.5 py-2 backdrop-blur-xl shadow-[inset_0_1px_1px_rgba(255,255,255,0.22)]">
        <span className="truncate text-caption font-medium text-white">{t(activeNode.labelKey)}</span>
        <span className="shrink-0 rounded-full border border-pink-400/30 bg-pink-500/20 px-2 py-0.5 font-mono text-[11px] text-pink-200">
          {t('landing.illustrationLabel')}
        </span>
      </div>
    </div>
  );
}
