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
