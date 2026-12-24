import 'server-only';
import { cookies } from 'next/headers';
import { getTranslations } from 'next-intl/server';
import { createFormatter, type Formatter } from './format';
import { resolveLocale, resolveLocalizedArray, resolveLocalizedField } from './resolve-field';
import type { Json, LocaleConfig } from './types';

/**
 * `packages/i18n` public server API. Application code imports from
 * `@vytanexa/i18n/server` and never from `next-intl` directly — see
 * I18N-ARCHITECTURE.md § 2 for why. `next-intl` itself is imported only in
 * this file, `client.tsx`, and each app's own `i18n/request.ts` (which was
 * already, correctly, the one place message-loading happens — this
 * redesign doesn't move that responsibility, see IMPLEMENTATION-SPEC § 1).
 */

/**
 * Static UI-chrome strings, namespace-scoped. A thin, intentional
 * passthrough of next-intl's own `getTranslations` — Tier A (static
 * messages) already worked correctly wherever it was used; the facade
 * exists so components depend on `@vytanexa/i18n`, not on which library
 * implements it, not because this needed new logic.
 */
export const getT = getTranslations;

/**
 * Resolves the current request's locale from the `locale` cookie
 * (identical precedence to `i18n/request.ts`: cookie → `defaultLocale`).
 */
export async function getResolvedLocale<L extends string>(config: LocaleConfig<L>): Promise<L> {
  return resolveLocale((await cookies()).get('locale')?.value, config);
}

/**
 * Helpers bound to the current request's locale. Await once at the top of a
 * Server Component, then call them synchronously (inside JSX and `.map`).
 */
export async function getLocalizer<L extends string>(config: LocaleConfig<L>) {
  const locale = await getResolvedLocale(config);
  return {
    locale,
    /** Resolves a `*_translations` JSONB field — see `resolve-field.ts`. */
    getLocalizedField: (translations: Json | null | undefined): string => resolveLocalizedField(translations, locale, config),
    getLocalizedArray: (translations: Json | null | undefined): string[] => resolveLocalizedArray(translations, locale, config),
    /** Number/date/currency/relative-time formatting. */
    formatter: createFormatter(locale, config) as Formatter,
  };
}
