import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: ['class'],
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          '"Noto Sans"',
          '"Noto Sans Devanagari"',
          '"Noto Sans Telugu"',
          'system-ui',
          '-apple-system',
          'BlinkMacSystemFont',
          '"Segoe UI"',
          'Roboto',
          'sans-serif',
        ],
        mono: [
          'ui-monospace',
          'SFMono-Regular',
          'Menlo',
          'Monaco',
          'Consolas',
          '"Liberation Mono"',
          'monospace',
        ],
      },
      colors: {
        canvas: 'rgb(var(--bg-canvas) / <alpha-value>)',
        surface: 'rgb(var(--bg-surface) / <alpha-value>)',
        elevated: 'rgb(var(--bg-elevated) / <alpha-value>)',
        subtle: 'rgb(var(--bg-subtle) / <alpha-value>)',
        ink: {
          primary: 'rgb(var(--text-primary) / <alpha-value>)',
          secondary: 'rgb(var(--text-secondary) / <alpha-value>)',
          muted: 'rgb(var(--text-muted) / <alpha-value>)',
        },
        border: {
          DEFAULT: 'rgb(var(--border-hairline) / <alpha-value>)',
          strong: 'rgb(var(--border-strong) / <alpha-value>)',
        },
        accent: {
          DEFAULT: 'rgb(var(--accent) / <alpha-value>)',
          hover: 'rgb(var(--accent-hover) / <alpha-value>)',
          fg: 'rgb(var(--accent-fg) / <alpha-value>)',
          soft: 'rgb(var(--accent-soft) / <alpha-value>)',
        },
        state: {
          confirmed: {
            bg: 'rgb(var(--state-confirmed-bg) / <alpha-value>)',
            fg: 'rgb(var(--state-confirmed-fg) / <alpha-value>)',
            border: 'rgb(var(--state-confirmed-border) / <alpha-value>)',
          },
          unclear: {
            bg: 'rgb(var(--state-unclear-bg) / <alpha-value>)',
            fg: 'rgb(var(--state-unclear-fg) / <alpha-value>)',
            border: 'rgb(var(--state-unclear-border) / <alpha-value>)',
          },
          missing: {
            bg: 'rgb(var(--state-missing-bg) / <alpha-value>)',
            fg: 'rgb(var(--state-missing-fg) / <alpha-value>)',
            border: 'rgb(var(--state-missing-border) / <alpha-value>)',
          },
        },
        danger: {
          bg: 'rgb(var(--danger-bg) / <alpha-value>)',
          fg: 'rgb(var(--danger-fg) / <alpha-value>)',
          border: 'rgb(var(--danger-border) / <alpha-value>)',
        },
        ring: 'rgb(var(--ring-focus) / <alpha-value>)',
      },
      spacing: {
        'grid-1': 'var(--space-1)',
        'grid-2': 'var(--space-2)',
        'grid-3': 'var(--space-3)',
        'grid-4': 'var(--space-4)',
        'grid-5': 'var(--space-5)',
        'grid-6': 'var(--space-6)',
        'grid-8': 'var(--space-8)',
      },
      borderRadius: {
        sm: 'var(--radius-sm)',
        md: 'var(--radius-md)',
        lg: 'var(--radius-lg)',
        xl: 'var(--radius-xl)',
      },
      boxShadow: {
        soft: 'var(--shadow-sm)',
        card: 'var(--shadow-md)',
        popover: 'var(--shadow-lg)',
      },
      fontSize: {
        display: ['clamp(2.25rem, 4vw, 3.25rem)', { lineHeight: '1.1', letterSpacing: '-0.025em', fontWeight: '600' }],
        h1: ['1.875rem', { lineHeight: '1.2', letterSpacing: '-0.02em', fontWeight: '600' }],
        h2: ['1.375rem', { lineHeight: '1.3', letterSpacing: '-0.015em', fontWeight: '600' }],
        h3: ['1.0625rem', { lineHeight: '1.4', letterSpacing: '-0.01em', fontWeight: '600' }],
        body: ['0.9375rem', { lineHeight: '1.6' }],
        'body-sm': ['0.8125rem', { lineHeight: '1.5' }],
        caption: ['0.75rem', { lineHeight: '1.4' }],
      },
    },
  },
  plugins: [],
};

export default config;
