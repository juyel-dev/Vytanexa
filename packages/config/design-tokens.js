/**
 * Vytanexa — Shared Design Tokens
 * Source of truth: VYTANEXA-BLUEPRINT.md § S01 (Brand System)
 * Shared between apps/web (user app) and apps/admin (admin panel) —
 * both use the SAME brand identity; density/spacing differs per-app
 * (see ADMIN-PANEL-SPEC.md § A01 for why admin diverges on spacing).
 *
 * These values are build-time only: Tailwind compiles them into static
 * utilities via packages/config/tailwind-preset.js. Although the same
 * defaults were historically seeded into `app_settings.theme_colors`
 * (DATABASE-SCHEMA.md § 1.5), no runtime code reads that column —
 * apps/web's app-settings query selects only logo_url / favicon_url /
 * homepage_settings. The admin Theme Editor therefore manages logo +
 * favicon only; its earlier brand-colour pickers were removed as dead
 * (see apps/admin/src/components/god-mode/ThemeEditor.tsx). Changing
 * brand colours means editing this file and redeploying.
 */

const colors = {
  brand: {
    50: '#EEF4FF',
    500: '#2D6FD9',
    600: '#1756C8',
    700: '#1245A8',
  },
  life: {
    50: '#E8FBF3',
    600: '#0CAF74',
    700: '#099460',
  },
  accent: {
    50: '#FFFBEB',
    500: '#F59E0B',
  },
  emergency: {
    50: '#FEF2F2',
    500: '#EF4444',
    600: '#DC2626',
  },
  tier: {
    free: '#94A3B8',
    basic: '#0CAF74',
    pro: '#1756C8',
    premium: '#7C3AED',
  },
  neutral: {
    50: '#F9FAFB',
    100: '#F3F4F6',
    200: '#E5E7EB',
    300: '#D1D5DB',
    400: '#9CA3AF',
    500: '#6B7280',
    600: '#4B5563',
    700: '#374151',
    800: '#1F2937',
    900: '#111827',
    950: '#0A0F1E',
  },
};

const fontFamily = {
  'bengali-display': ['var(--font-bengali-display)', 'Noto Sans Bengali', 'sans-serif'],
  'bengali-body': ['var(--font-bengali-body)', 'Hind Siliguri', 'sans-serif'],
  sans: ['var(--font-sans)', 'Plus Jakarta Sans', 'Inter', 'sans-serif'],
  mono: ['JetBrains Mono', 'Courier New', 'monospace'],
};

const borderRadius = {
  xs: '4px',
  sm: '8px',
  md: '12px',
  lg: '16px',
  xl: '20px',
  '2xl': '24px',
  '3xl': '32px',
};

const boxShadow = {
  card: '0 2px 12px rgba(23,86,200,0.07), 0 1px 3px rgba(0,0,0,0.04)',
  brand: '0 4px 16px rgba(23,86,200,0.20)',
};

const motion = {
  easeOut: 'cubic-bezier(0.16, 1, 0.3, 1)',
  easeIn: 'cubic-bezier(0.7, 0, 0.84, 0)',
  easeInOut: 'cubic-bezier(0.65, 0, 0.35, 1)',
  easeSpring: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
};

module.exports = { colors, fontFamily, borderRadius, boxShadow, motion };
