import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@vytanexa/database';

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
  return data ?? [];
}
