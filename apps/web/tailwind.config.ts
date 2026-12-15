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
        // Doctor Mode surface palette (blue-tinted, from the approved Doctor Home/Profile references).
        // Replaces ~40 one-off hex values that were scattered through the doctor-portal components.
        dp: {
          ink: '#10234C',        // headings, key numbers
          body: '#425477',       // paragraph text
          muted: '#536789',      // labels, helper text (>= 4.5:1 on white)
          line: '#DCE7FF',       // card borders, dividers
          tint: '#EAF2FF',       // icon chips, soft fills
          wash: '#F5F9FF',       // hover / gradient wash
          primary: '#1763D1',    // icons, links
          action: '#155EEF',     // filled buttons
          'action-dark': '#124CC2', // pressed state
        },
      },
      // Doctor Mode scale: one radius ladder, three depth levels, two easings.
      // Cards use dp-lg, rows/inputs dp-md, small controls dp-sm, hero dp-xl.
      borderRadius: {
        'dp-sm': '12px',
        'dp-md': '16px',
        'dp-lg': '22px',
        'dp-xl': '28px',
      },
      boxShadow: {
        // rest: a card sitting on the page; raised: pressed-near / current item; float: hero and menus.
        'dp-rest': '0 1px 2px rgba(16,35,76,.05), 0 4px 14px rgba(16,35,76,.05)',
        'dp-raised': '0 2px 4px rgba(16,35,76,.06), 0 10px 24px rgba(16,35,76,.09)',
        'dp-float': '0 4px 10px rgba(16,35,76,.08), 0 18px 40px rgba(16,35,76,.14)',
        'dp-live': '0 0 0 1px rgba(12,175,116,.35), 0 8px 22px rgba(12,175,116,.18)',
      },
      transitionTimingFunction: {
        'dp-out': 'cubic-bezier(.2,.8,.2,1)',
        'dp-spring': 'cubic-bezier(.34,1.45,.64,1)',
      },
      // User-app-specific layout constants, S01 § 9
      spacing: {
        'topbar': '56px',
        'navbar': '64px',
        'fab-size': '56px',
      },
      keyframes: {
        // Doctor Mode entry: a short rise with a small overshoot (spring easing set on the animation).
        'dp-rise': {
          '0%': { opacity: '0', transform: 'translateY(14px) scale(.985)' },
          '100%': { opacity: '1', transform: 'translateY(0) scale(1)' },
        },
        'dp-fade': {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        // Day change: the new day arrives from the side you moved towards.
        'dp-slide-next': {
          '0%': { opacity: '0', transform: 'translateX(28px)' },
          '100%': { opacity: '1', transform: 'translateX(0)' },
        },
        'dp-slide-prev': {
          '0%': { opacity: '0', transform: 'translateX(-28px)' },
          '100%': { opacity: '1', transform: 'translateX(0)' },
        },
        // Ribbon drops out from the blue Home hero, then settles naturally.
        'ribbon-drop': {
          '0%': { opacity: '0', transform: 'translateY(-16px) scaleY(.82)' },
          '72%': { opacity: '1', transform: 'translateY(2px) scaleY(1.02)' },
          '100%': { opacity: '1', transform: 'translateY(0) scaleY(1)' },
        },
        'ribbon-retract': {
          '0%': { opacity: '1', transform: 'translateY(0) scaleY(1)' },
          '100%': { opacity: '0', transform: 'translateY(-10px) scaleY(.94)' },
        },
        // One soft sheen wave after the ribbon has fully entered.
        'ribbon-sheen': {
          '0%': { transform: 'translateX(-140%) skewX(-18deg)', opacity: '0' },
          '15%': { opacity: '.9' },
          '100%': { transform: 'translateX(420%) skewX(-18deg)', opacity: '0' },
        },
      },
      animation: {
        'dp-rise': 'dp-rise 520ms cubic-bezier(.34,1.45,.64,1) both',
        'dp-fade': 'dp-fade 220ms ease-out both',
        'dp-slide-next': 'dp-slide-next 380ms cubic-bezier(.2,.8,.2,1) both',
        'dp-slide-prev': 'dp-slide-prev 380ms cubic-bezier(.2,.8,.2,1) both',
        'ribbon-drop': 'ribbon-drop 430ms cubic-bezier(.2,.75,.2,1) both',
        'ribbon-retract': 'ribbon-retract 340ms ease-in both',
        'ribbon-sheen': 'ribbon-sheen 850ms ease-out 460ms both',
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
