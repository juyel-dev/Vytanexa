/** App-specific, pre-bound server i18n helpers — mirrors `apps/web/src/lib/i18n.ts`. */
import {
  getLocalizer as _getLocalizer,
  getResolvedLocale as _getResolvedLocale,
} from '@vytanexa/i18n/server';
import { localeConfig, type Locale } from '@/i18n/config';

export function getResolvedLocale(): Promise<Locale> {
  return _getResolvedLocale(localeConfig);
}

export function getLocalizer() {
  return _getLocalizer(localeConfig);
}
