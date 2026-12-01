import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@vytanexa/database';

/**
 * Slugs of pages that already have a fixed entry in the app (More > Support,
 * report-wrong-info and list-your-practice links elsewhere). A custom page with
 * one of these slugs must not also appear under More > Info (issue #149).
 */
export const BUILT_IN_PAGE_SLUGS = [
  'support',
  'terms',
  'privacy',
  'report-wrong-info',
  'list-your-practice',
] as const;

/** Drops custom pages whose slug is a built-in destination; keeps order. */
export function excludeBuiltInPages<T extends { slug: string }>(pages: readonly T[]): T[] {
  const builtIn = new Set<string>(BUILT_IN_PAGE_SLUGS);
  return pages.filter((page) => !builtIn.has(page.slug.trim().toLowerCase()));
}

/**
 * Custom Pages menu injection — VYTANEXA-BLUEPRINT.md § S16 "Custom
 * Pages Injection (Admin God Mode)": "Rendered from custom_pages
 * WHERE show_in_menu=true ORDER BY menu_order ... routes to
 * /page/[slug] ... zero app redeploy, fully data-driven menu." RLS
 * (`custom_pages_public_read`) already filters to published pages.
 */
export async function getMenuCustomPages(supabase: SupabaseClient<Database>) {
  const { data, error } = await supabase
    .from('custom_pages')
    .select('slug, title, menu_icon')
    .eq('show_in_menu', true)
    .order('menu_order');

  if (error) {
    console.error('getMenuCustomPages failed:', error.message);
    return [];
  }
  return excludeBuiltInPages(data ?? []);
}
