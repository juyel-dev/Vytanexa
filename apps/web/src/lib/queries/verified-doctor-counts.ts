import type { SupabaseClient } from '@supabase/supabase-js';
import { countByCategory } from '@/lib/specialties';

const PAGE = 1000; // PostgREST's default row cap; page past it so counts never silently truncate.
const MAX_PAGES = 50;

/**
 * Verified-doctor count per category id. One rule for the homepage grid and the
 * /specialties directory (same `verification_status = 'verified'` filter as
 * queryDoctorList), so the numbers cannot drift apart.
 */
export async function fetchVerifiedDoctorCounts(
  supabase: SupabaseClient<any, any, any>
): Promise<Map<string, number>> {
  const rows: { category_id: string }[] = [];
  for (let page = 0; page < MAX_PAGES; page++) {
    const { data, error } = await supabase
      .from('doctors')
      .select('category_id')
      .eq('verification_status', 'verified')
      .order('id', { ascending: true })
      .range(page * PAGE, page * PAGE + PAGE - 1);
    if (error) throw new Error(error.message);
    rows.push(...((data ?? []) as { category_id: string }[]));
    if (!data || data.length < PAGE) break;
  }
  return countByCategory(rows);
}
