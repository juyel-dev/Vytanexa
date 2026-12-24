/**
 * App-specific, pre-bound server i18n helpers — thin wrappers around
 * `@vytanexa/i18n/server`, closed over `localeConfig`. Server Components:
 * `const { getLocalizedField } = await getLocalizer();`
 *
 * This module is `server-only` and MUST NOT be imported from a
 * `'use client'` file; client code uses `./i18n-client`, and pure helpers
 * live in `./i18n-shared`.
 */
import {
  getLocalizer as _getLocalizer,
  getResolvedLocale as _getResolvedLocale,
} from '@vytanexa/i18n/server';
import { localeConfig, type Locale } from '@/i18n/config';

export { LANGUAGE_NAMES, LANGUAGE_OPTIONS, SPOKEN_LANGUAGE_LABELS, toBengaliDigits, formatRelativeTimeBn } from './i18n-shared';

export function getResolvedLocale(): Promise<Locale> {
  return _getResolvedLocale(localeConfig);
}

export function getLocalizer() {
  return _getLocalizer(localeConfig);
}
