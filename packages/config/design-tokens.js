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
  // Scales completed additively (issue #252): shades in between/beyond the
  // original brand anchors are interpolated from those anchors so every
  // colour utility used in apps/admin and apps/web resolves to a token.
  // Existing values are unchanged. apps/admin/src/lib/color-tokens.test.ts
  // fails the build if a component references an undefined shade again.
  brand: {
    50: '#EEF4FF',
    100: '#D9E5FB',
    200: '#AEC8F2',
    300: '#83AAEA',
    400: '#588DE1',
    500: '#2D6FD9',
    600: '#1756C8',
    700: '#1245A8',
    800: '#0F398A',
    900: '#0C2E71',
    950: '#0B2A66',
  },
  life: {
    50: '#E8FBF3',
    100: '#D4F4E7',
    200: '#ACE6D0',
    300: '#84D8B9',
    400: '#5CCBA2',
    500: '#34BD8B',
    600: '#0CAF74',
    700: '#099460',
    800: '#07794F',
    900: '#066441',
    950: '#055A3A',
  },
  accent: {
    50: '#FFFBEB',
    100: '#FEF1D2',
    200: '#FCDCA0',
    300: '#F9C76F',
    400: '#F7B33D',
    500: '#F59E0B',
    600: '#C6820B',
    700: '#96660A',
    800: '#7B5208',
    900: '#644305',
    950: '#553804',
  },
  emergency: {
    50: '#FEF2F2',
    100: '#FCDFDF',
    200: '#F9B8B8',
    300: '#F69191',
    400: '#F26B6B',
    500: '#EF4444',
    600: '#DC2626',
    700: '#B41F1F',
    800: '#941A1A',
    900: '#791515',
    950: '#6E1313',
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
