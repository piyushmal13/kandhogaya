// ═══════════════════════════════════════════════════
//   DESIGN TOKEN SYSTEM  -  IFXTrades
//   A semantic single source of truth for the public site.
// ═══════════════════════════════════════════════════

export const tokens = {
  colors: {
    background: 'var(--ifx-bg)',
    surface: 'var(--ifx-surface)',
    surfaceElevated: 'var(--ifx-surface-elevated)',
    text: 'var(--ifx-text)',
    textSoft: 'var(--ifx-text-soft)',
    textMuted: 'var(--ifx-text-muted)',
    border: 'var(--ifx-border)',
    borderStrong: 'var(--ifx-border-strong)',
    brand: 'var(--ifx-brand)',
    brandStrong: 'var(--ifx-brand-strong)',
    accent: 'var(--ifx-accent)',
    warning: 'var(--ifx-warning)',
    danger: 'var(--ifx-danger)',
  },
  spacing: {
    navHeight: '5rem',
    navHeightMobile: '4rem',
    section: '6rem',
    sectionLg: '8rem',
    content: '3rem',
    contentLg: '5rem',
  },
  radius: {
    card: '1.25rem',
    panel: '1rem',
    button: '999px',
    pill: '999px',
    input: '0.875rem',
  },
  shadows: {
    card: 'var(--ifx-shadow-card)',
    panel: 'var(--ifx-shadow-panel)',
    glow: 'var(--ifx-shadow-glow)',
  },
  gradients: {
    brand: 'linear-gradient(135deg, var(--ifx-brand) 0%, var(--ifx-accent) 100%)',
    panel: 'linear-gradient(180deg, rgba(255,255,255,0.08) 0%, rgba(255,255,255,0.02) 100%)',
    page: 'radial-gradient(circle at top, rgba(0,163,255,0.16), transparent 38%), radial-gradient(circle at bottom right, rgba(99,230,255,0.12), transparent 28%)',
  },
} as const;

export type DesignTokens = typeof tokens;
