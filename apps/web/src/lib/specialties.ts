/**
 * Pure helpers for the all-specialties directory (#203). Kept free of I/O so
 * the counting rule and the search rule can be unit-tested.
 */

export type SpecialtyRow = {
  id: string;
  slug: string;
  name_translations: unknown;
  icon_key: string | null;
};

/** Group verified-doctor rows by category. The rule (verified only) lives in the query that feeds this. */
export function countByCategory(rows: ReadonlyArray<{ category_id: string }>): Map<string, number> {
  const counts = new Map<string, number>();
  for (const row of rows) counts.set(row.category_id, (counts.get(row.category_id) ?? 0) + 1);
  return counts;
}

/** Case-, accent- and width-insensitive form used for matching. */
export function normalizeForSearch(text: string): string {
  return text.normalize('NFKC').toLocaleLowerCase().trim().replace(/\s+/g, ' ');
}

/** Keep items whose display name contains the query. An empty query keeps everything, order unchanged. */
export function filterByName<T extends { name: string }>(items: readonly T[], query: string): T[] {
  const q = normalizeForSearch(query);
  if (!q) return [...items];
  return items.filter((item) => normalizeForSearch(item.name).includes(q));
}
