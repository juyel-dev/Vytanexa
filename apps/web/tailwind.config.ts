import type { Config } from 'tailwindcss';

// Shared brand tokens (colors/fonts/radius/shadow) — see
// VYTANEXA-BLUEPRINT.md § S01 and packages/config/design-tokens.js
const sharedPreset = require('@vytanexa/config');

const config: Config = {
  presets: [sharedPreset],
  content: [
    './src/app/**/*.{ts,tsx}',
    './src/components/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        // Warm off-white canvas behind grouped card lists (More screen,
        // issue #82). Cards sit on it in plain white; kept out of the shared
        // brand preset because only app-surface layouts use it.
        paper: '#F7F5F0',
      },
      // User-app-specific layout constants, S01 § 9
      spacing: {
        'topbar': '56px',
        'navbar': '64px',
        'fab-size': '56px',
      },
      keyframes: {
        // Install ribbon (components/pwa/InstallPromptHost): drops in from the top.
        'ribbon-in': {
          '0%': { opacity: '0', transform: 'translateY(-8px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        // Button-less confirmation: in, hold, out — total length = CONFIRM_TOTAL_MS (1.5s).
        'ribbon-flash': {
          '0%': { opacity: '0', transform: 'translateY(-8px)' },
          '10%': { opacity: '1', transform: 'translateY(0)' },
          '88%': { opacity: '1', transform: 'translateY(0)' },
          '100%': { opacity: '0', transform: 'translateY(-4px)' },
        },
      },
      animation: {
        'ribbon-in': 'ribbon-in 220ms ease-out both',
        'ribbon-flash': 'ribbon-flash 1500ms ease-in-out both',
      },
      zIndex: {
        dropdown: '100',
        sticky: '200',
        // Top app bar: above page content/sticky sub-bars, below the bottom nav.
        // (`topbar` was only defined as a spacing value, so `z-topbar` did nothing.)
        topbar: '250',
        navbar: '300',
        fab: '400',
        sheet: '500',
        modal: '600',
        toast: '700',
        overlay: '800',
        splash: '900',
      },
    },
  },
  plugins: [],
};

export default config;
